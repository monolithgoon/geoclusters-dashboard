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
   res.status(200).render("docs/index", {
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
const createUniqueHeadingId = () => {
   const occurrences = new Map();
   return (heading) => {
      const baseId = readmeHeadingId(heading);
      const occurrence = occurrences.get(baseId) ?? 0;
      occurrences.set(baseId, occurrence + 1);
      return occurrence === 0 ? baseId : `${baseId}-${occurrence}`;
   };
};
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

   res.status(200).render("docs/feature-backlog", {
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

   res.status(200).render("docs/issue-backlog", {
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

   res.status(200).render("docs/readme", {
      title: "README",
      sections,
      readmeHtml,
   });
}, "renderReadmeErr");

/**
 * Render DIAGRAMS.md as the guide page linking to the frontend and backend
 * diagram views.
 * @param {object} req - Express request.
 * @param {object} res - Express response used to render the Pug page.
 * @remarks Asynchronous errors are forwarded to Express error middleware by catchAsync.
 */
exports.renderDiagramsIndex = catchAsync(async (req, res) => {
   const diagramsGuidePath = path.resolve(__dirname, "..", "..", "documentation", "DIAGRAMS.md");
   const markdown = await fs.readFile(diagramsGuidePath, "utf8");
   const navigationHeadingId = createUniqueHeadingId();
   const sections = marked.lexer(markdown)
      .filter((token) => token.type === "heading")
      .map((token) => ({
         id: navigationHeadingId(token.text),
         title: token.text,
         level: token.depth,
      }))
      .filter(({ level }) => level >= 2 && level <= 3);
   const renderer = new Renderer();
   renderer.html = (html) => escapeHtml(html);
   const renderedHeadingId = createUniqueHeadingId();
   renderer.heading = (text, level, raw) =>
      `<h${level} id="${escapeHtml(renderedHeadingId(raw || text))}">${text}</h${level}>\n`;
   renderer.link = readmeRenderer.link;
   renderer.image = readmeRenderer.image;
   renderer.checkbox = readmeRenderer.checkbox;
   const diagramsGuideHtml = marked.parse(markdown, {
      gfm: true,
      renderer,
   });

   res.status(200).render("docs/diagrams-index", {
      title: "Runtime and Architecture Diagrams",
      sections,
      diagramsGuideHtml,
   });
}, "renderDiagramsIndexErr");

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

   res.status(200).render("docs/git", {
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

   res.status(200).render("docs/decisions", {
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
   const diagramStatusGroups = [
      {
         id: "current",
         label: "Current implementation",
         description: "These diagrams describe behavior found in the current code. Notes call out known incomplete paths where they affect the trace.",
      },
      {
         id: "proposed",
         label: "Proposed architecture",
         description: "These diagrams visualize target boundaries from the cited ADRs. They are proposals, not claims about the deployed runtime.",
      },
   ];
   const components = await Promise.all([
      {
         group: "frontend",
         id: "dom-controller",
         status: "current",
         title: "DOM controller",
         sourcePath: "server/public/src/__js/features/geoclusters-map/controllers/dom-controller.js",
         sourceUrl: "/src/__js/features/geoclusters-map/controllers/dom-controller.js",
         runtimeOverviewFile: "dom-controller-runtime-overview.mmd",
         runtimeDetailFile: "dom-controller-runtime.mmd",
         architectureFile: "dom-controller-architecture.mmd",
         sectionDescription: "The overview follows initialization and the main dashboard interactions; the detail panel traces individual handlers and their guards; the architecture panel groups code by ownership and dependency. A cluster-feature card is the sidebar UI for one GeoJSON Feature in the selected cluster's FeatureCollection; the card and Feature are not interchangeable. A \"plot click\" means clicking the Mapbox fill layer rendered for that same Feature on the cluster-plots map, not clicking anywhere on a map. The map handler sends that Feature's ID in the cluster-plot-map-click event, and the DOM controller uses the ID to find and expand its sidebar card.",
         runtimeOverviewDescription: "After one-time setup loads and renders the cluster results and feature listing, the flow branches into list browsing and selection. Clicking a cluster result opens that cluster's details and builds cards from its GeoJSON features. From that selected-cluster listing, clicking a cluster-feature card expands its drawer, pans the cluster-plots map to the feature, and opens its popup. A click on a rendered Mapbox cluster-plot polygon instead dispatches the cluster-plot-map-click event; the DOM controller uses its feature ID to expand the matching card. The maps controller separately handles the popup and feature-detail modal opened by that map click.",
         runtimeDetailDescription: "Trace each handler through its guards, state changes, and rendering effects. Cluster-result selection finds the result row, parses and validates its embedded GeoJSON, then populates cluster details and generates the selected cluster's feature cards. A card click either collapses the selected card and resets the cluster-plots map, or expands the card, finds its matching GeoJSON feature, pans the map, and opens a popup. The map-event listener accepts only a string feature ID and expands an element matching the cluster-feature-card selector; it does not run the card-click handler. Other branches cover cluster and feature search, filters, sorting, page size and mode, scroll thresholds, outside clicks, and modal close/reset, including early exits for missing elements, invalid records, or unmatched cards.",
         architectureDescription: "This is a dependency and responsibility map, not an execution timeline. Inside the module boundary, cluster-result state is distinct from the selected cluster's feature-card list state; helpers, renderers, click sequences, and DOM-population facades operate on those separate concerns. Outside it, the cluster-results controller handles cluster filtering, sorting, and pagination calculations; shared utilities provide DOM, GeoJSON, and markup operations; APP_STATE holds the GeoJSON currently rendered on the map; and _RenderEngine exposes map operations. Solid edges indicate direct calls, dotted edges show event or shared-helper relationships, and plain links connect functions to state they read or update.",
      },
      {
         group: "frontend",
         id: "maps-controller",
         status: "current",
         title: "Maps controller",
         sourcePath: "server/public/src/__js/features/geoclusters-map/maps/map-controller.js",
         sourceUrl: "/src/__js/features/geoclusters-map/maps/map-controller.js",
         runtimeOverviewFile: "maps-controller-runtime-overview.mmd",
         runtimeDetailFile: "maps-controller-runtime.mmd",
         architectureFile: "maps-controller-architecture.mmd",
         sectionDescription: "The overview traces how cluster GeoJSON becomes interactive map layers; the detail follows layer setup and specific hover, click, and modal handlers; the architecture view shows which modules own map state and delegate rendering. A \"plot click\" here means a click on a rendered Mapbox fill layer for a cluster plot. It is distinct from a click on a sidebar card and from interactions with the Leaflet map inside the feature-detail modal.",
         runtimeOverviewDescription: "The render engine turns cluster GeoJSON features into plot geometry and Mapbox fill and outline layers on the cluster-plots map. Hover changes the plot's visual emphasis. Clicking a plot's fill layer opens a Mapbox popup, dispatches the cluster-plot-map-click event so the DOM controller can expand the matching cluster-feature card in the selected cluster's listing, and prepares the plot bounds for the Leaflet feature-detail modal map.",
         runtimeDetailDescription: "Follow renderClusterPlotsOnSidemap from geometry preparation through Mapbox layer creation, replacement, and click/hover handler registration. For a fill-layer click, the handler reads the clicked feature, dispatches cluster-plot-map-click with the layer ID, opens the Mapbox popup, highlights the clicked plot with a separate layer, and prepares bounds for the Leaflet feature-detail modal. The modal branch covers its shown/hidden lifecycle, resize and drag handlers, and cleanup; the final branch derives boundary measurements from polygon corners. The diagram also marks a data handoff to verify: getLayerData does not return featureIndex, although the modal path reads layerData.featureIndex.",
         architectureDescription: "This is a map of responsibilities rather than click order or modal lifecycle. The DOM controller calls the exported _RenderEngine facade; map-controller delegates to Leaflet- and Mapbox-specific controllers and uses map instances, tile/layer configuration, settings, and shared geometry, GeoJSON, and popup-markup helpers. The diagram separates Leaflet map and layer-group work from Mapbox interactive layers, popups, and map events, and shows the state owned by the map-controller submodules.",
      },
      {
         group: "frontend",
         id: "dashboard-state-data",
         status: "current",
         title: "Dashboard state and data",
         sourcePath: "server/public/src/__js/state/app-state.js",
         sourceUrl: "/src/__js/state/app-state.js",
         runtimeOverviewFile: "dashboard-state-data-runtime-overview.mmd",
         runtimeDetailFile: "dashboard-state-data-runtime.mmd",
         architectureFile: "dashboard-state-data-architecture.mmd",
         sectionDescription: "These current-code views connect startup, settings reads, APP_STATE caches, and the dashboard's timed cluster refresh. Settings are still read from controls; app-state.js is an in-memory cache rather than durable storage. The refresh path is incomplete: its merge references an undefined collectionName, and newly fetched clusters are not rendered on the map.",
         runtimeOverviewDescription: "Follow DOM-ready startup as it snapshots control defaults, caches server-embedded clusters, renders them, fetches admin boundaries, and schedules polling. The map and settings consumers read current browser state rather than a hydrated preferences store.",
         runtimeDetailDescription: "Trace the timed metadata comparison, per-cluster fetches, attempted cache merge, and backoff. The current cacheNewClusters call throws because it references an undefined collectionName, aborting the callback before the sidebar refresh; that refresh would not render new clusters on the map.",
         architectureDescription: "See the current responsibilities of app.js, the settings controls adapter, the cluster poller, map controllers, and APP_STATE. APP_STATE holds data collections and rendered-GeoJSON references plus legacy settings snapshot methods; the app saves a default snapshot at startup, while interaction code continues to poll controls.",
      },
      {
         group: "frontend",
         id: "frontend-target-boundaries",
         status: "proposed",
         title: "Frontend ownership and data-platform target",
         authorityLinks: [
            { label: "ADR-001 — frontend boundaries", url: "/docs/decisions.html#adr-001" },
         ],
         runtimeOverviewFile: "frontend-target-runtime-overview.mmd",
         runtimeDetailFile: "frontend-target-runtime.mmd",
         architectureFile: "frontend-target-architecture.mmd",
         sectionDescription: "This target view translates ADR-001's page, feature, map-platform, data-platform, state, and shared ownership into startup and update flows. Its connector, batcher, coordinator, scheduler, and settings-store nodes are proposed boundaries, not existing modules.",
         runtimeOverviewDescription: "Follow the intended page-to-feature mount and data-update path: connector, generic normalization, batching, coordination, feature rules, then scheduled map-source writes. Page and feature interaction state stays with its owner.",
         runtimeDetailDescription: "Trace the target feature lifecycle, source registration, listener cleanup, update coordination, and settings-store consumption. The data-platform coordinates source-independent work; the map platform owns map-source write timing.",
         architectureDescription: "This target ownership map separates page composition, domain features, generic map and data platforms, transient page/feature state, shared settings, and persistence. It complements the broader mixed current/target overview in the dashboard architecture source.",
      },
      {
         group: "frontend",
         id: "settings-store",
         status: "proposed",
         title: "Settings store and persistence target",
         authorityLinks: [
            { label: "ADR-001 — frontend boundaries", url: "/docs/decisions.html#adr-001" },
            { label: "ADR-002 — settings contract", url: "/docs/decisions.html#adr-002" },
         ],
         runtimeOverviewFile: "settings-store-runtime-overview.mmd",
         runtimeDetailFile: "settings-store-runtime.mmd",
         architectureFile: "settings-store-architecture.mmd",
         sectionDescription: "The exact settings endpoint shape and save policy remain open under MAINT-007.",
         runtimeOverviewDescription: "Follow settings hydration from the signed-in server record or anonymous localStorage through schema validation and defaults into one in-memory store, then through controls and subscribers to persistence.",
         runtimeDetailDescription: "Trace preference updates and reset through the same store and persistence adapter. On save failure, the application reports the error and keeps the last valid in-memory settings.",
         architectureDescription: "See the proposed ownership split between controls, settings consumers, schema, store, persistence adapter, browser storage, and the authenticated server boundary. The existing app-state snapshots and AVG controls adapter are migration sources, not competing target owners.",
      },
      {
         group: "backend",
         id: "view-controller",
         status: "current",
         title: "View controller",
         diagramDirectory: documentationFlowchartPath,
         runtimeOverviewFile: path.join("runtime", "view-controller-overview.mmd"),
         runtimeDetailFile: path.join("runtime", "view-controller-runtime.mmd"),
         architectureFile: path.join("architecture", "view-controller.mmd"),
         sectionDescription: "The view-controller diagrams trace Express page handlers, not the route definitions that dispatch requests to them. The overview separates handlers that read Markdown or Mermaid sources from handlers that use request/application locals; the detail names their transformations and Pug outputs; the architecture view maps those handlers to shared renderers, helpers, and dependencies.",
         runtimeOverviewDescription: "The controller serves a documentation index; Markdown pages for the feature and issue backlogs, README, decisions register, Git cheat sheet, and DIAGRAMS guide; frontend/backend diagram pages that load Mermaid files; and landing/dashboard pages populated from request or application locals. The guide at /docs/diagrams reads documentation/DIAGRAMS.md, while /docs/diagrams/frontend.html and /docs/diagrams/backend.html load the corresponding diagram groups.",
         runtimeDetailDescription: "Follow each handler's actual work: feature-backlog progress generation; heading navigation and Markdown parsing for the issue backlog, README, decisions register, Git cheat sheet, and DIAGRAMS guide; parallel Mermaid-file reads for the frontend/backend diagram pages; regional-summary fallback from response locals to app locals to cache; and dashboard rendering from application locals. catchAsync forwards rejected handler promises to Express error middleware.",
         architectureDescription: "This view maps dependencies and outputs rather than request order. Filesystem and path helpers load Markdown and Mermaid sources; marked renderers escape raw HTML, assign heading IDs, and keep navigation anchors aligned; shared transformations add backlog progress. The handlers compose these helpers with configuration or cached summary data and render their matching Pug pages, including the DIAGRAMS guide and the separate frontend/backend diagram views.",
      },
      {
         group: "backend",
         id: "geocluster-cache",
         status: "current",
         title: "Geo-cluster cache and data delivery",
         runtimeOverviewFile: "geocluster-cache-runtime-overview.mmd",
         runtimeDetailFile: "geocluster-cache-runtime.mmd",
         architectureFile: "geocluster-cache-architecture.mmd",
         sectionDescription: "These current-code views distinguish three data paths: the startup/webhook worker fetches and normalizes upstream geocluster collections into local JSON files; page requests read cached files and place summaries or cluster data in Express locals for Pug; browser GeoJSON requests read local files and return JSON. The diagrams show current ownership, not a proposed service split. The Express listener starts before the startup cache refresh finishes, and the worker's file writes are not awaited, so startup does not gate requests on completed writes.",
         runtimeOverviewDescription: "The worker runs after server startup or a cache webhook, fetches configured collections from the external geoclusters API, normalizes the cluster documents, and writes JSON under server/localdata. Landing/dashboard requests read those cached files and prepare page data; browser requests to the GeoJSON routes read local files on demand and return JSON.",
         runtimeDetailDescription: "Trace startup through database connection and the Express listener into the cache worker, then follow its API fetch, GeoJSON normalization, and local-file writes. Separately, landing/dashboard middleware reads cached files and places summaries or cluster records in response/application locals before Pug renders; GeoJSON routes read local files and send JSON without using that page-rendering path. Webhook requests invoke the same worker refresh.",
         architectureDescription: "This ownership view separates server startup, Express route modules, page/GeoJSON/webhook controllers, the cache worker, upstream API, and localdata files. data-controller.js currently owns file reads, cache access, and aggregation; view-controller.js renders page data from locals, while GeoJSON handlers return file contents as JSON. The cache/file work has not yet been extracted into a service.",
      },
      {
         group: "backend",
         id: "server-target-boundaries",
         status: "proposed",
         title: "Server HTTP and service boundaries",
         authorityLinks: [
            { label: "ADR-003 — server boundaries", url: "/docs/decisions.html#adr-003" },
            { label: "ADR-002 — settings contract", url: "/docs/decisions.html#adr-002" },
         ],
         runtimeOverviewFile: "server-boundary-runtime-overview.mmd",
         runtimeDetailFile: "server-boundary-runtime.mmd",
         architectureFile: "server-boundary-architecture.mmd",
         sectionDescription: "This is a proposed server design, not a description of the running request path. It applies ADR-003's route/controller/middleware/service boundaries and ADR-002's authenticated settings persistence contract; settings endpoint and storage details remain undecided.",
         runtimeOverviewDescription: "Follow the proposed request path from an explicit Express route through optional authentication middleware, a domain controller, and a service that owns its data source; errors reach global error middleware. These are target responsibilities, not a trace of current handlers.",
         runtimeDetailDescription: "The detailed target flow follows an authenticated settings request from route and authorization through a settings controller/service to a per-user record and back to the browser store. Anonymous preferences remain in browser storage. The endpoint shape and persistence mechanics are deliberately not specified.",
         architectureDescription: "Compare the current mixed controller ownership with the proposed route/controller/middleware boundary, extracted cache and GeoJSON services, shared Markdown and handler-factory support, and the settings service governed by ADR-002. Only the target nodes describe the intended split; they do not imply those modules already exist.",
      },
   ]
      .filter(({ group }) => group === diagramGroup)
      .map(async ({ diagramDirectory = diagramsPath, ...component }) => ({
         ...component,
         runtimeOverview: await fs.readFile(path.join(diagramDirectory, component.runtimeOverviewFile), "utf8"),
         runtimeDetail: await fs.readFile(path.join(diagramDirectory, component.runtimeDetailFile), "utf8"),
         architecture: await fs.readFile(path.join(diagramDirectory, component.architectureFile), "utf8"),
      })));

   res.status(200).render("docs/diagrams", {
      title: `${diagramGroupLabel} Runtime and Architecture Diagrams`,
      diagramGroup,
      diagramGroupLabel,
      diagramGroupDescription: diagramGroup === "frontend"
         ? "Explore current dashboard controller, settings, and data behavior alongside clearly labeled ADR-001 and ADR-002 target views."
         : "Explore the current view-controller and cache/data flows alongside the proposed ADR-002 and ADR-003 server boundaries.",
      diagramStatusGroups,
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
   res.status(200).render('landing/index', {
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
      res.status(200).render('dashboard/index', {
         title: APP_CONFIG.appTitle,
         developer: APP_CONFIG.appDeveloper,
         user: APP_CONFIG.appOwner,
         mapsApiTokens: APP_CONFIG.mapsApiTokens,
         geoClusters: req.app.locals.returnedClusters,
         totalNumFeatures: req.app.locals.clustersSummary.totalNumFeatures,
      });

      next();

}, `renderDashboardErr`);