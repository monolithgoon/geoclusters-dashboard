`use strict`
/**
 * Server-side view controller for rendering application pages.
 *
 * This module reads Markdown documentation, converts it to sanitized HTML with
 * marked, adds presentation data such as backlog progress, and passes the
 * resulting values to Pug templates. It also renders landing and dashboard
 * pages from request-local or application-local data. Database access and data
 * aggregation belong to dataController and route middleware, not this module.
 *
 * Every exported route handler is wrapped with catchAsync so asynchronous
 * failures are forwarded to Express error middleware.
 */

const fs = require("fs/promises");
const path = require("path");
const { marked, Renderer } = require("marked");
const chalk = require('../utils/chalk-messages.js');
const APP_CONFIG = require("../config/config.js");
const catchAsync = require("../middlewares/catch-async-server-error.js");
const dataController = require("./data-controller.js");

/**
 * Render the documentation landing page with links to the existing guides.
 * @param {object} req - Express request.
 * @param {object} res - Express response used to render the Pug page.
 * @remarks Asynchronous errors are forwarded to Express error middleware by catchAsync.
 */
exports.renderDocsIndex = catchAsync(async (req, res) => {
   res.status(200).render("docs-index", {
      title: "Documentation",
   });
}, "renderDocsIndexErr");

/**
 * Selects the visual treatment used for feature-backlog progress indicators.
 * @type {"wireframe" | "solid"}
 */
const FEATURE_BACKLOG_PROGRESS_STYLE = "wireframe";

/**
 * Escape text for safe inclusion in an HTML text or attribute value.
 * @param {*} value - Value to convert to an escaped string.
 * @returns {string} HTML-escaped text.
 */
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
   "&": "&amp;",
   "<": "&lt;",
   ">": "&gt;",
   '"': "&quot;",
   "'": "&#39;",
})[character]);

/**
 * Build the disabled checklist control used by Markdown-backed pages.
 * @param {boolean} checked - Whether the visual checkbox is checked.
 * @param {string} label - Accessible label for the input.
 * @returns {string} HTML for the checklist control.
 */
const renderBacklogCheckbox = (checked, label) =>
   `<label class="xbox">
      <input class="feature-backlog-checkbox" type="checkbox"${checked ? " checked" : ""} disabled aria-label="${escapeHtml(label)}">
      <i aria-hidden="true"></i>
      <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
         <path pathLength="1" d="M5 5l10 10"></path>
         <path pathLength="1" d="M15 5L5 15"></path>
      </svg>
   </label>`;

/**
 * Render backlog links, mapping repository source paths to their GitHub view.
 * @param {string} href - Markdown link target.
 * @param {string | null} title - Optional link title.
 * @param {string} text - Rendered link text.
 * @returns {string} Safe HTML for the link or plain text for an unsafe target.
 */
const renderBacklogLink = (href, title, text) => {
   const sourcePath = /^\.\.\/server\/(.+)$/.exec(href)?.[1];
   let targetHref = href;

   if (sourcePath) {
      if (sourcePath.split("/").includes("..")) return text;
      const sourceType = sourcePath.endsWith("/") ? "tree" : "blob";
      targetHref = `https://github.com/monolithgoon/geoclusters-dashboard/${sourceType}/master/server/${sourcePath}`;
   }

   const safeHref = /^(https?:\/\/|mailto:|\/|#|\.{1,2}\/)/i.test(targetHref) ? targetHref : null;
   if (!safeHref) return text;

   const titleAttribute = title ? ` title="${escapeHtml(title)}"` : "";
   return `<a href="${escapeHtml(safeHref)}"${titleAttribute}>${text}</a>`;
};

/**
 * Feature-backlog Markdown renderer. Escapes raw HTML, assigns stable heading
 * IDs, creates the summary status filter, and renders checklist items.
 * @type {import("marked").Renderer}
 */
const backlogRenderer = new Renderer();
backlogRenderer.html = (html) => escapeHtml(html);
backlogRenderer.heading = (text, level, raw) => {
   if (level === 2 && raw.toLowerCase() === "summary") {
      return `<div class="feature-backlog-summary-heading">
         <h${level} id="summary">${text}</h${level}>
         <label class="visually-hidden" for="feature-backlog-status-filter">Filter issues by status</label>
         <select id="feature-backlog-status-filter" aria-label="Filter issues by status">
            <option value="all">All statuses</option>
            <option value="open">Untouched (Open)</option>
            <option value="wip">WIP (Partial / Needs verification)</option>
            <option value="completed">Completed</option>
         </select>
      </div>\n`;
   }

   const featureId = raw.match(/^((?:AVG|LANDING|DRAFT)-\d{3})\b/);
   const id = featureId
      ? featureId[1].toLowerCase()
      : raw.toLowerCase().trim().replace(/[^\w -]/g, "").replace(/\s+/g, "-");

   return `<h${level} id="${escapeHtml(id)}">${text}</h${level}>\n`;
};
backlogRenderer.checkbox = (checked) => renderBacklogCheckbox(checked, "acceptance criterion");
backlogRenderer.link = renderBacklogLink;
backlogRenderer.image = (_href, _title, text) => escapeHtml(text);

/**
 * Derive a stable DOM ID for an issue heading.
 * Issue codes use their lowercase identifier; other headings become kebab-case
 * slugs.
 *
 * @param {string} heading - Raw Markdown heading text.
 * @returns {string} A safe, stable heading id.
 */
const issueIdFromHeading = (heading) => {
   const issueCode = heading.match(/^((?:AVG|LANDING|BUG|OPT|MAINT)-\d{3})\b/i)?.[1];
   if (issueCode) return issueCode.toLowerCase();

   return heading
      .toLowerCase()
      .trim()
      .replace(/[^\w -]/g, "")
      .replace(/\s+/g, "-");
};

/**
 * Issue-backlog Markdown renderer. Escapes raw HTML, assigns stable IDs to
 * headings, and renders checklist items and only safe links.
 * @type {import("marked").Renderer}
 */
const issueRenderer = new Renderer();
issueRenderer.html = (html) => escapeHtml(html);
issueRenderer.heading = (text, level, raw) => {
   const heading = raw || text;
   return `<h${level} id="${escapeHtml(issueIdFromHeading(heading))}">${text}</h${level}>\n`;
};
issueRenderer.checkbox = (checked) => renderBacklogCheckbox(checked, "issue checklist item");
issueRenderer.link = renderBacklogLink;
issueRenderer.image = (_href, _title, text) => escapeHtml(text);

/**
 * Generated-README Markdown renderer. Escapes raw HTML and unsafe images,
 * assigns heading IDs, and permits only safe links and local README images.
 * @type {import("marked").Renderer}
 */
const readmeRenderer = new Renderer();
readmeRenderer.html = (html) => escapeHtml(html);
const readmeHeadingId = (heading) => heading
   .toLowerCase()
   .trim()
   .replace(/[^\w -]/g, "")
   .replace(/\s+/g, "-");
readmeRenderer.heading = (text, level, raw) => {
   return `<h${level} id="${escapeHtml(readmeHeadingId(raw || text))}">${text}</h${level}>\n`;
};
readmeRenderer.link = (href, title, text) => {
   const safeHref = /^(https?:\/\/|mailto:|\/|#|\.{1,2}\/)/i.test(href) ? href : null;
   if (!safeHref) return text;
   const titleAttribute = title ? ` title="${escapeHtml(title)}"` : "";
   return `<a href="${escapeHtml(safeHref)}"${titleAttribute}>${text}</a>`;
};
readmeRenderer.image = (href, title, text) => {
   const localDocumentationImage = /^documentation\/images\/readme\/[^?#]+\.(?:png|jpe?g|gif|webp)$/i.test(href);
   if (!localDocumentationImage) return escapeHtml(text);
   const safeSrc = `/${href.replace(/^\/+/, "")}`;
   const titleAttribute = title ? ` title="${escapeHtml(title)}"` : "";
   return `<img src="${escapeHtml(safeSrc)}" alt="${escapeHtml(text)}"${titleAttribute} loading="lazy">`;
};
readmeRenderer.checkbox = (checked) => renderBacklogCheckbox(checked, "key feature");

const decisionHeadingId = (heading) =>
   heading.toLowerCase().trim().replace(/[^\w -]/g, "").replace(/\s+/g, "-");

const createDecisionsRenderer = (decisionId = "") => {
   const renderer = new Renderer();
   renderer.html = (html) => escapeHtml(html);
   renderer.heading = (text, level, raw) => {
      const heading = raw || text;
      const decisionCode = heading.match(/^(ADR-\d{3})\b/i)?.[1];
      const id = decisionCode
         ? decisionCode.toLowerCase()
         : decisionId
            ? `${decisionId}-${decisionHeadingId(heading)}`
            : decisionHeadingId(heading);
      return `<h${level} id="${escapeHtml(id)}">${text}</h${level}>\n`;
   };
   renderer.link = readmeRenderer.link;
   renderer.image = (_href, _title, text) => escapeHtml(text);
   return renderer;
};

const renderDecisionMarkdown = (markdown, decisionId = "") =>
   marked.parse(markdown, {
      gfm: true,
      renderer: createDecisionsRenderer(decisionId),
   });

/**
 * Count acceptance criteria by feature and add progress placeholders to the
 * backlog summary table. Each feature's completed/total counts drive the SVG
 * progress bars inserted after Markdown conversion.
 *
 * @param {string} markdown - Feature backlog Markdown.
 * @returns {{markdown: string, criteriaByFeature: Map<string, {completed: number, total: number}>}}
 * The updated Markdown and criterion counts keyed by feature code.
 */
function addSummaryProgress(markdown) {
   const criteriaByFeature = new Map();
   let currentFeature = null;

   markdown.split(/\r?\n/).forEach((line) => {
      const featureHeading = /^### ((?:AVG|LANDING)-\d{3})\b/.exec(line);
      if (featureHeading) {
         currentFeature = featureHeading[1];
         criteriaByFeature.set(currentFeature, { completed: 0, total: 0 });
         return;
      }

      if (/^##\s/.test(line)) {
         currentFeature = null;
         return;
      }

      if (currentFeature && /^\s*-\s+\[[ xX]\]/.test(line)) {
         const criteria = criteriaByFeature.get(currentFeature);
         criteria.total += 1;
         if (/^\s*-\s+\[[xX]\]/.test(line)) criteria.completed += 1;
      }
   });

   const lines = markdown.split(/\r?\n/);
   const summaryStart = lines.findIndex((line) => /^## Summary\s*$/.test(line));
   if (summaryStart < 0) return { markdown, criteriaByFeature };

   let summaryEnd = lines.findIndex((line, index) => index > summaryStart && /^##\s/.test(line));
   if (summaryEnd < 0) summaryEnd = lines.length;

   let headerIndex = -1;
   let featureColumnIndex = -1;
   for (let index = summaryStart + 1; index < summaryEnd; index += 1) {
      if (!lines[index].includes("|")) continue;
      const cells = lines[index].split("|").map((cell) => cell.trim().toLowerCase());
      featureColumnIndex = cells.indexOf("feature");
      if (featureColumnIndex >= 0) {
         headerIndex = index;
         break;
      }
   }
   if (headerIndex < 0) return { markdown, criteriaByFeature };

   const addProgressCell = (line, value) => {
      const cells = line.split("|");
      cells.splice(featureColumnIndex + 1, 0, value);
      return cells.join("|");
   };

   lines[headerIndex] = addProgressCell(lines[headerIndex], " Progress ");
   const dividerIndex = headerIndex + 1;
   if (dividerIndex < summaryEnd && /^\s*\|[\s:|-]+\|\s*$/.test(lines[dividerIndex])) {
      lines[dividerIndex] = addProgressCell(lines[dividerIndex], " --- ");
   }

   for (let index = dividerIndex + 1; index < summaryEnd; index += 1) {
      const row = lines[index];
      if (!row.includes("|")) continue;
      const firstCell = row.split("|")[1] ?? "";
      const featureCode = /\[((?:AVG|LANDING)-\d{3})\]/.exec(firstCell)?.[1];
      if (featureCode) {
         lines[index] = addProgressCell(row, ` FEATURE_PROGRESS_${featureCode} `);
      }
   }

   return { markdown: lines.join("\n"), criteriaByFeature };
}

/**
 * Render the feature backlog, including its generated summary counts,
 * acceptance-criterion progress bars, and feature navigation data.
 * @param {object} req - Express request.
 * @param {object} res - Express response used to render the Pug page.
 * @remarks Asynchronous errors are forwarded to Express error middleware by catchAsync.
 */
exports.renderFeatureBacklog = catchAsync(async (req, res) => {
   const backlogPath = path.resolve(__dirname, "..", "..", "documentation", "feature-backlog.md");
   const markdown = await fs.readFile(backlogPath, "utf8");
   const normalizedMarkdown = markdown.replace(/<a id="[^"]+"><\/a>\s*/g, "");
   const { markdown: markdownWithProgress, criteriaByFeature } = addSummaryProgress(normalizedMarkdown);
   const issues = Array.from(
      markdownWithProgress.matchAll(/^### ((?:AVG|LANDING)-\d{3})\s*[—-]\s*(.+)$/gm),
      ([, id, title]) => ({ id: id.toLowerCase(), label: id, title: title.trim() })
   );
   let backlogHtml = marked.parse(markdownWithProgress, {
      gfm: true,
      renderer: backlogRenderer,
   });
   criteriaByFeature.forEach(({ completed, total }, featureCode) => {
      const ratio = total ? completed / total : 0;
      const label = `${completed} of ${total} acceptance criteria complete`;
      const progressSvg = FEATURE_BACKLOG_PROGRESS_STYLE === "solid"
         ? `<svg class="feature-backlog-progress feature-backlog-progress--solid" viewBox="0 0 120 12" width="120" height="12" role="img" aria-label="${label}" focusable="false" shape-rendering="crispEdges"><title>${label}</title><rect class="feature-backlog-progress-track" width="120" height="12"></rect><rect class="feature-backlog-progress-fill" width="${ratio * 120}" height="12"></rect></svg>`
         : `<svg class="feature-backlog-progress feature-backlog-progress--wireframe" viewBox="0 0 120 12" width="120" height="12" role="img" aria-label="${label}" focusable="false" shape-rendering="crispEdges"><title>${label}</title><rect class="feature-backlog-progress-outline" x="0.5" y="0.5" width="119" height="11"></rect><rect class="feature-backlog-progress-fill" x="2" y="2" width="${ratio * 116}" height="8"></rect></svg>`;
      backlogHtml = backlogHtml.replaceAll(`FEATURE_PROGRESS_${featureCode}`, progressSvg);
   });

   res.status(200).render("feature-backlog", {
      title: "Feature Backlog",
      issues,
      backlogHtml,
   });
}, "renderFeatureBacklogErr");

/**
 * Render the issue backlog and build navigation entries from its headings.
 * @param {object} req - Express request.
 * @param {object} res - Express response used to render the Pug page.
 * @remarks Asynchronous errors are forwarded to Express error middleware by catchAsync.
 */
exports.renderIssueBacklog = catchAsync(async (req, res) => {
   const issueBacklogPath = path.resolve(__dirname, "..", "..", "documentation", "issue-backlog.md");
   const markdown = await fs.readFile(issueBacklogPath, "utf8");
   const headings = marked.lexer(markdown)
      .filter((token) => token.type === "heading" && token.depth >= 2 && token.depth <= 3)
      .map((token) => {
         const issueCode = token.text.match(/^((?:AVG|LANDING|BUG|OPT|MAINT)-\d{3})\s*[—-]\s*(.+)$/i);
         return {
            id: issueIdFromHeading(token.text),
            label: issueCode?.[1] ?? "SECTION",
            title: issueCode?.[2] ?? token.text,
            level: token.depth,
         };
      });
   const issueBacklogHtml = marked.parse(markdown.replace(/<a id="[^"]+"><\/a>\s*/g, ""), {
      gfm: true,
      renderer: issueRenderer,
   });

   res.status(200).render("issue-backlog", {
      title: "Issue Backlog",
      issueBacklogNavigation: headings,
      issueBacklogHtml,
   });
}, "renderIssueBacklogErr");

/**
 * Render README.md as a navigable documentation page after removing
 * synchronization markers; diagram source is inserted by the README sync
 * script before this handler reads the file.
 * @param {object} req - Express request.
 * @param {object} res - Express response used to render the Pug page.
 * @remarks Asynchronous errors are forwarded to Express error middleware by catchAsync.
 */
exports.renderReadme = catchAsync(async (req, res) => {
   const readmePath = path.resolve(__dirname, "..", "..", "README.md");
   const markdownWithMarkers = await fs.readFile(readmePath, "utf8");
   const markdown = markdownWithMarkers.replace(
      /<!--\s*README_DIAGRAMS_(?:START|END)\s*-->[ \t]*\r?\n?/gi,
      ""
   );
   const sections = marked.lexer(markdown)
      .filter((token) => token.type === "heading" && token.depth >= 2 && token.depth <= 3)
      .map((token) => ({
         id: readmeHeadingId(token.text),
         title: token.text,
         level: token.depth,
      }));
   const readmeHtml = marked.parse(markdown, {
      gfm: true,
      renderer: readmeRenderer,
   });

   res.status(200).render("readme", {
      title: "README",
      sections,
      readmeHtml,
   });
}, "renderReadmeErr");

/**
 * Render the Git cheat sheet as a navigable Markdown documentation page.
 * @param {object} req - Express request.
 * @param {object} res - Express response used to render the Pug page.
 * @remarks Asynchronous errors are forwarded to Express error middleware by catchAsync.
 */
exports.renderGitCheatSheet = catchAsync(async (req, res) => {
   const gitCheatSheetPath = path.resolve(__dirname, "..", "..", "documentation", "git-cheatsheet.md");
   const markdown = await fs.readFile(gitCheatSheetPath, "utf8");
   const sections = marked.lexer(markdown)
      .filter((token) => token.type === "heading" && token.depth >= 2 && token.depth <= 3)
      .map((token) => ({
         id: readmeHeadingId(token.text),
         title: token.text,
         level: token.depth,
      }));
   const gitCheatSheetHtml = marked.parse(markdown, {
      gfm: true,
      renderer: readmeRenderer,
   });

   res.status(200).render("git", {
      title: "Git Cheat Sheet",
      sections,
      gitCheatSheetHtml,
   });
}, "renderGitCheatSheetErr");

/**
 * Render the living architecture decisions register with direct navigation to
 * each ADR.
 * @param {object} req - Express request.
 * @param {object} res - Express response used to render the Pug page.
 * @remarks Asynchronous errors are forwarded to Express error middleware by catchAsync.
 */
exports.renderDecisions = catchAsync(async (req, res) => {
   const decisionsPath = path.resolve(__dirname, "..", "..", "documentation", "architecture-decisions.md");
   const markdown = await fs.readFile(decisionsPath, "utf8");
   const recordMatches = Array.from(markdown.matchAll(/^## (ADR-\d{3})\s*[—-]\s*(.+)$/gm));
   const introMarkdown = markdown.slice(0, recordMatches[0]?.index ?? markdown.length);
   const decisions = recordMatches.map((match, index) => {
      const start = match.index;
      const end = recordMatches[index + 1]?.index ?? markdown.length;
      const recordMarkdown = markdown.slice(start, end);
      const sectionMatches = Array.from(recordMarkdown.matchAll(/^### (.+)$/gm));
      const headerEnd = sectionMatches[0]?.index ?? recordMarkdown.length;
      const sections = sectionMatches.map((sectionMatch, sectionIndex) => {
         const sectionEnd = sectionMatches[sectionIndex + 1]?.index ?? recordMarkdown.length;
         return {
            id: decisionHeadingId(sectionMatch[1]),
            html: renderDecisionMarkdown(
               recordMarkdown.slice(sectionMatch.index, sectionEnd),
               match[1].toLowerCase()
            ),
         };
      });

      return {
         id: match[1].toLowerCase(),
         label: match[1].toUpperCase(),
         title: match[2].trim(),
         headerHtml: renderDecisionMarkdown(recordMarkdown.slice(0, headerEnd), match[1].toLowerCase()),
         sections,
      };
   });

   res.status(200).render("decisions", {
      title: "Architecture Decisions",
      introHtml: renderDecisionMarkdown(introMarkdown),
      decisions,
   });
}, "renderDecisionsErr");

/**
 * Load the frontend or backend controller diagrams and explanatory copy.
 * Runtime panels are rendered before the architecture panel by the Pug template.
 * @param {object} req - Express request.
 * @param {object} res - Express response used to render the Pug page.
 * @remarks Asynchronous errors are forwarded to Express error middleware by catchAsync.
 */
exports.renderDiagrams = catchAsync(async (req, res) => {
   const diagramGroup = req.params.diagramGroup;
   const diagramsPath = path.resolve(__dirname, "..", "public", "diagrams");
   const diagramGroupLabel = diagramGroup === "frontend" ? "Frontend" : "Backend";
   const documentationFlowchartPath = path.resolve(
      __dirname,
      "..",
      "..",
      "documentation",
      "mermaid",
      "flowchart"
   );
   const components = await Promise.all([
      {
         group: "frontend",
         id: "dom-controller",
         title: "DOM controller",
         sourcePath: "server/public/src/__js/features/avg-map/dom-controller.js",
         sourceUrl: "/src/__js/features/avg-map/dom-controller.js",
         runtimeOverviewFile: "dom-controller-runtime-overview.mmd",
         runtimeDetailFile: "dom-controller-runtime.mmd",
         architectureFile: "dom-controller-architecture.mmd",
         sectionDescription: "The page stacks a user-journey overview above a handler-level trace, with the module architecture beside them. The overview follows one-time setup into the dashboard's main interaction groups and shows how a plot click reaches the corresponding feature card. The detailed trace is for investigating a particular event: it shows the guards and state transitions for cluster and feature search, filters, sorting, pagination modes, scrolling, selection, outside clicks, and reset/close behavior, including the early exits when required elements or valid records are missing. The architecture view changes perspective from time to ownership: it separates module-local state and click/render logic from imported services, then explains which responsibilities are delegated to those dependencies and how calls, events, and state references connect.",
         runtimeOverviewDescription: "Read this as a user-journey map for the dashboard's DOM controller. It starts with one-time setup—wiring controls, loading the cluster records, and drawing the initial cluster and feature lists—then returns to an idle point from which the main interactions branch. Cluster browsing and feature browsing converge on list rendering, while cluster selection opens its detail panel and feature cards. A plot click follows the same feature-card expansion path as a card click, making the map-to-sidebar handoff visible without the lower-level checks.",
         runtimeDetailDescription: "This flow is for tracing an individual event through its guards, state changes, and render consequences. The upper branches distinguish cluster search, facets, clearing, sort, page size/mode, and infinite-scroll thresholds from feature search and paging; the lower branches follow cluster GeoJSON validation, modal state, card collapse/expansion, map-originated IDs, outside clicks, and close/reset behavior. Missing DOM elements, invalid records, and clicks with no matching card return early rather than continuing through the selection path. Use the function labels and decision branches to locate exactly where a particular interaction changes or leaves controller state.",
         architectureDescription: "This is a dependency and responsibility map, not an execution timeline. Inside the module boundary it groups cluster-list state separately from feature-list state, then shows the helpers, render functions, click sequences, and DOM-population facades that operate on them. Outside that boundary are the imported services: the cluster-results controller owns filtering and pagination calculations, shared utilities handle DOM/GeoJSON/markup concerns, APP_STATE carries rendered selection data, and _RenderEngine owns map operations. Solid edges indicate direct calls, dotted edges call out event/shared-helper relationships, and plain links connect functions to the state they read or update.",
      },
      {
         group: "frontend",
         id: "maps-controller",
         title: "Maps controller",
         sourcePath: "server/public/src/__js/features/avg-map/maps/map-controller.js",
         sourceUrl: "/src/__js/features/avg-map/maps/map-controller.js",
         runtimeOverviewFile: "maps-controller-runtime-overview.mmd",
         runtimeDetailFile: "maps-controller-runtime.mmd",
         architectureFile: "maps-controller-architecture.mmd",
         sectionDescription: "The page stacks a lifecycle overview above the implementation trace, with architecture beside them. The overview establishes the main map journey—GeoJSON to interactive layers—and distinguishes the lightweight hover response from the click's popup, DOM-selection, and detail-map outcomes. The detailed trace is for following ownership and timing: it covers layer creation/replacement and event registration, then follows click data through the DOM event and popup into clicked-layer highlighting and the feature-detail modal's open, resize, and cleanup branches. It also expands the polygon-boundary measurement work. The architecture panel is a dependency map rather than another event sequence: it shows the DOM-to-_RenderEngine boundary and the configuration, settings, shared helpers, Leaflet, and Mapbox responsibilities behind rendering. The detail flow also flags that `getLayerData` does not return `featureIndex` although a later modal step reads it.",
         runtimeOverviewDescription: "This is the lifecycle at a glance: cluster GeoJSON enters the render engine, becomes buffered or original plot geometry, and is installed as Mapbox fill/outline layers with click and hover handlers. From the waiting state, hover only changes visual emphasis, whereas a click branches into separate outcomes: open a popup, notify the DOM controller so it can select the matching card, and prepare bounds for the feature-detail map. Follow this overview to understand how one map action coordinates both the map and dashboard before diving into the handler-level detail.",
         runtimeDetailDescription: "The detailed trace follows the implementation from renderClusterPlotsOnSidemap through geometry preparation, layer replacement, saved layer references, and event registration. On click, it tracks the feature data into the popup and custom DOM event, then through clicked-layer highlighting and the feature-detail modal; the modal branch distinguishes an already-open modal from the Bootstrap shown/hidden lifecycle and includes resize, drag, and cleanup behavior. The final branch shows how polygon corners become midpoint, bearing, and distance details. The getLayerData node explicitly notes that featureIndex is not part of its returned object, while a later modal step reads layerData.featureIndex—keep that handoff in view when investigating feature-index behavior.",
         architectureDescription: "Use this diagram to see the module's major collaborators and where map-library responsibilities begin; unlike the runtime panels, it does not describe click order or modal lifecycle. The dashboard's DOM controller calls the exported _RenderEngine facade, which relies on map instances, tile/layer configuration, settings, and shared geometry, GeoJSON, and popup-markup helpers. Monitoring and activity-alert utilities are also direct collaborators. Leaflet supplies map/layer-group behavior, while Mapbox handles interactive layers, popups, and map events.",
      },
      {
         group: "backend",
         id: "view-controller",
         title: "View controller",
         diagramDirectory: documentationFlowchartPath,
         runtimeOverviewFile: path.join("runtime", "view-controller-overview.mmd"),
         runtimeDetailFile: path.join("runtime", "view-controller-runtime.mmd"),
         architectureFile: path.join("architecture", "view-controller.mmd"),
         sectionDescription: "The runtime overview groups the controller's page types, while the detailed flow traces each handler from its route data through reading, transformation, and Pug rendering. The architecture view separates imported services, shared Markdown helpers and renderers, and the seven exported route handlers.",
         runtimeOverviewDescription: "Follow each route family from request dispatch to its page response: Markdown-backed documentation pages, including the ADR register, read and prepare their source, while landing and dashboard views use data already placed in response or application locals.",
         runtimeDetailDescription: "Trace the per-handler work and branching: feature backlog summary and progress generation, issue, README, and ADR navigation, parallel diagram loading, regional-summary fallback precedence from response locals to app locals to cache, and dashboard data rendering. The shared error edge shows how catchAsync forwards asynchronous failures to Express.",
         architectureDescription: "This view maps ownership rather than request timing. It shows the imported filesystem, Markdown, configuration, logging, error-wrapper, and data-controller dependencies; the module's escaping, heading, progress, and renderer helpers; and how each of the seven exported handlers composes them.",
      },
   ]
      .filter(({ group }) => group === diagramGroup)
      .map(async ({ diagramDirectory = diagramsPath, ...component }) => ({
         ...component,
         runtimeOverview: await fs.readFile(path.join(diagramDirectory, component.runtimeOverviewFile), "utf8"),
         runtimeDetail: await fs.readFile(path.join(diagramDirectory, component.runtimeDetailFile), "utf8"),
         architecture: await fs.readFile(path.join(diagramDirectory, component.architectureFile), "utf8"),
      })));

   res.status(200).render("diagrams", {
      title: `${diagramGroupLabel} Runtime and Architecture Diagrams`,
      diagramGroup,
      diagramGroupLabel,
      diagramGroupDescription: diagramGroup === "frontend"
         ? "Explore the dashboard's frontend DOM and map controllers, with runtime behavior and architecture shown for each."
         : "Explore the backend view controller, with its request handling runtime and module architecture.",
      components,
   });
}, "renderDiagramsErr");

/**
 * Render the landing page using a regional summary from response locals,
 * application locals, or the data controller's cache, in that order.
 * @param {object} req - Express request with application-local cluster totals.
 * @param {object} res - Express response used to render the Pug page.
 * @param {Function} next - Express continuation passed to the async wrapper.
 */
exports.renderLandingPage = catchAsync(async(req, res, next) => {

   console.log(chalk.success(`SUCCESSFULLY CALLED 'renderLandingPage' VIEW CONTROLLER FN. `));
   const regionalSummary = Array.isArray(res.locals.regionalSummary)
      ? res.locals.regionalSummary
      : Array.isArray(req.app.locals.regionalSummary)
         ? req.app.locals.regionalSummary
         : dataController.getCachedRegionalSummary();
   const a = req.app.locals.clustersSummary.totalNumClusters
   const b = req.app.locals.clustersSummary.totalNumFeatures
   console.log({a})
   console.log({b})

   // Render the landing Pug template with application and summary variables.
   res.status(200).render('landing', {
      title: APP_CONFIG.appTitle,
      developer: APP_CONFIG.appDeveloper,
      user: APP_CONFIG.appOwner,
      mapsApiTokens: APP_CONFIG.mapsApiTokens,
      totalNumClusters: req.app.locals.clustersSummary.totalNumClusters,
      totalNumFeatures: req.app.locals.clustersSummary.totalNumFeatures,
      regionalSummary,
   });
   
}, `renderLandingPageErr`);

/**
 * Render the authenticated AVG dashboard from cluster and feature data
 * populated in application locals by route middleware, then continue the
 * middleware chain.
 * @param {object} req - Express request with application-local dashboard data.
 * @param {object} res - Express response used to render the Pug page.
 * @param {Function} next - Express continuation called after rendering.
 */
exports.renderAVGDashboard = catchAsync(async(req, res, next) => {

   console.log(chalk.success(`SUCCESSFULLY CALLED 'renderAVGDashboard' VIEW CONTROLLER FN. `));
      
      // Render the dashboard Pug template with cluster and feature variables.
      res.status(200).render('dashboard', {
         title: APP_CONFIG.appTitle,
         developer: APP_CONFIG.appDeveloper,
         user: APP_CONFIG.appOwner,
         mapsApiTokens: APP_CONFIG.mapsApiTokens,
         geoClusters: req.app.locals.returnedClusters,
         totalNumFeatures: req.app.locals.clustersSummary.totalNumFeatures,
      });

      next();

}, `renderDashboardErr`);