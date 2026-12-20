import { renderMermaidDiagrams } from "../shared/utils/ui/mermaid-widgets.js";
import {
	BACKLOG_CODE_PATTERN,
	BACKLOG_FOCUS_BOX_OUTSET,
} from "../shared/constants/backlog-ui-config.js";
import {
   formatRelativeReviewDate,
   matchesReviewGroup,
} from "../shared/utils/review-date.js";
import { initCollapsibleCodeBlocks } from "../shared/utils/ui/collapsible-code-blocks.js";
import { initMobileSidebarMenu } from "../shared/utils/ui/mobile-sidebar-menu.js";
import { initMarkdownCodeCopy } from "../shared/utils/ui/markdown-code-copy.js";

const content = document.querySelector(".feature-backlog-content");
const main = document.querySelector(".feature-backlog-main");
const sidebar = document.querySelector(".feature-backlog-sidebar");

initMobileSidebarMenu({
   pageSelector: ".feature-backlog-page",
   sidebarSelector: ".feature-backlog-sidebar",
   toggleSelector: ".feature-backlog-menu-toggle",
   backdropSelector: ".feature-backlog-sidebar-backdrop",
});

/* ---------- Mermaid diagrams ---------- */

renderMermaidDiagrams(content, "feature-backlog").then(() => {
   initCollapsibleCodeBlocks(content, "feature-backlog-code-block");
   initMarkdownCodeCopy(content);
});

/* ---------- Summary filters: status, last reviewed, priority ---------- */

const SUMMARY_FILTERS = [
   {
      id: "feature-backlog-status-filter",
      label: "Filter summary by status",
      options: [
         ["all", "All statuses"],
         ["open", "Untouched (Open)"],
         ["wip", "WIP (Partial / Needs verification)"],
         ["completed", "Completed"],
      ],
   },
   {
      id: "feature-backlog-reviewed-filter",
      label: "Filter summary by last reviewed",
      options: [
         ["all", "Any review date"],
         ["today", "Reviewed today"],
         ["week", "Reviewed this week"],
         ["month", "Reviewed this month"],
         ["older", "Reviewed over a month ago"],
         ["never", "Never reviewed"],
      ],
   },
   {
      id: "feature-backlog-priority-filter",
      label: "Filter summary by priority",
      options: [
         ["all", "All priorities"],
         ["critical", "Critical"],
         ["high", "High"],
         ["medium", "Medium"],
         ["low", "Low"],
      ],
   },
];

const statusGroups = {
   open: ["open"],
   wip: ["partial", "needs verification"],
};

function ensureSummaryFilters() {
   if (!content) return null;

   const summary = content.querySelector("#summary")
      ?? Array.from(content.querySelectorAll("h2"))
         .find((heading) => heading.textContent.trim().toLowerCase() === "summary");
   if (!summary) return null;

   let heading = summary.closest(".feature-backlog-summary-heading");
   if (!heading) {
      heading = document.createElement("div");
      heading.className = "feature-backlog-summary-heading";
      summary.replaceWith(heading);
      heading.append(summary);
   }

   let container = heading.querySelector(".feature-backlog-summary-filters");
   if (!container) {
      container = document.createElement("div");
      container.className = "feature-backlog-summary-filters";
      heading.append(container);
   }

   const searchId = "feature-backlog-search-filter";
   let searchInput = document.getElementById(searchId);
   if (!searchInput) {
      searchInput = document.createElement("input");
      searchInput.id = searchId;
   }
   searchInput.type = "search";
   searchInput.placeholder = "Search features";
   searchInput.setAttribute("aria-label", "Search features");
   container.append(searchInput);

   const selects = {};
   SUMMARY_FILTERS.forEach(({ id, label, options }) => {
      let select = document.getElementById(id);
      if (!select) {
         select = document.createElement("select");
         select.id = id;
      }
      const selectedValue = select.value;
      select.replaceChildren(...options.map(([value, text]) => new Option(text, value)));
      if (options.some(([value]) => value === selectedValue)) select.value = selectedValue;
      select.setAttribute("aria-label", label);
      container.append(select);
      selects[id] = select;
   });

   return { heading, searchInput, selects };
}

function initSummaryFilters() {
   const filters = ensureSummaryFilters();
   if (!filters) return;

   const { heading, searchInput, selects } = filters;
   const statusFilter = selects["feature-backlog-status-filter"];
   const reviewedFilter = selects["feature-backlog-reviewed-filter"];
   const priorityFilter = selects["feature-backlog-priority-filter"];

   const table = heading.nextElementSibling?.matches("table") ? heading.nextElementSibling : null;
   const headings = table
      ? Array.from(table.querySelectorAll("thead th")).map((cell) => cell.textContent.trim().toLowerCase())
      : [];
   const statusIndex = headings.indexOf("status");
   const priorityIndex = headings.indexOf("priority");

   const rowCodeOf = (row) => codeOf(row.cells[0]?.textContent)
      || codeOf(row.querySelector('a[href^="#"]')?.getAttribute("href").slice(1));
   const linkCodeOf = (link) => codeOf(link.querySelector(".feature-backlog-issue-id")?.textContent)
      || codeOf(link.hash.slice(1));

   const rows = table ? Array.from(table.querySelectorAll("tbody tr")) : [];
   const rowByCode = new Map(rows.map((row) => [rowCodeOf(row), row]));
   const links = Array.from(document.querySelectorAll(".feature-backlog-issue"));

   const emptyMessage = document.createElement("p");
   emptyMessage.className = "feature-backlog-empty";
   emptyMessage.textContent = "No features match the selected filters.";
   emptyMessage.hidden = true;
   (features[0] ?? table)?.before(emptyMessage);

   const pillValue = (feature, kind) => feature?.querySelector(
      `.feature-backlog-pill[data-kind="${kind}"] .feature-backlog-pill-value`
   );
   const cellText = (row, index) => (
      row && index >= 0 ? row.cells[index]?.textContent.trim().toLowerCase() ?? "" : ""
   );

   // Attributes come from the feature's own pills, falling back to its summary row
   const attributesFor = (code) => {
      const feature = featureByCode.get(code);
      const row = rowByCode.get(code);
      const reviewed = pillValue(feature, "reviewed")?.getAttribute("datetime");
      return {
         status: pillValue(feature, "status")?.textContent.trim().toLowerCase() ?? cellText(row, statusIndex),
         priority: pillValue(feature, "priority")?.textContent.trim().toLowerCase() ?? cellText(row, priorityIndex),
         reviewed,
      };
   };

   const applyFilters = (syncView = true) => {
      const completedOnly = statusFilter.value === "completed";
      const allowedStatuses = statusGroups[statusFilter.value];
      const reviewGroup = reviewedFilter.value;
      const priorityValue = priorityFilter.value;
      const searchTerm = searchInput.value.trim().toLowerCase();

      rows.forEach((row) => {
         const code = rowCodeOf(row);
         row.classList.toggle("feature-backlog-summary-row-done", attributesFor(code).status === "done");
      });

      const matches = (code) => {
         const entry = attributesFor(code);
         const feature = featureByCode.get(code);
         const row = rowByCode.get(code);
         const link = links.find((item) => linkCodeOf(item) === code);
         const searchableText = [code, row?.textContent, feature?.textContent, link?.textContent]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
         return (!searchTerm || searchableText.includes(searchTerm))
            && (completedOnly
            ? hasCompletedFeature(feature)
            : !allowedStatuses || allowedStatuses.includes(entry.status))
            && (priorityValue === "all" || entry.priority === priorityValue)
            && matchesReviewGroup(reviewGroup, entry.reviewed);
      };

      rows.forEach((row) => { row.hidden = !matches(rowCodeOf(row)); });
      links.forEach((link) => { link.hidden = !matches(linkCodeOf(link)); });

      let visibleFeatures = 0;
      features.forEach((feature) => {
         const show = matches(feature.dataset.featureCode);
         feature.hidden = !show;
         if (show) visibleFeatures += 1;
      });
      emptyMessage.hidden = visibleFeatures > 0 || features.length === 0;

      if (!syncView) return;

      if (clickedFeature?.hidden) clickedFeature = null;
      if (focusedFeature?.hidden) {
         focusedFeature = null;
         focusBox.classList.remove("is-visible");
      }
      requestAnimationFrame(() => {
         if (main && issueLinks.length) syncActiveIssueToScroll();
         syncFocusToScroll();
      });
   };

   Object.values(selects).forEach((select) => select.addEventListener("change", () => applyFilters(true)));
   searchInput.addEventListener("input", () => applyFilters(true));
   applyFilters(false);
}

/* ---------- Relative "last reviewed", pills and legend ---------- */

function labelOf(paragraph) {
   const strong = paragraph?.firstElementChild;
   return paragraph?.tagName === "P" && strong?.tagName === "STRONG"
      ? strong.textContent.trim().toLowerCase()
      : "";
}

function valueAfterLabel(paragraph) {
   return paragraph.textContent.slice(paragraph.firstElementChild.textContent.length).trim();
}

function createPill(label, value, kind, isoDate) {
   const pill = document.createElement("span");
   pill.className = "feature-backlog-pill";
   pill.dataset.kind = kind;

   const labelElement = document.createElement("span");
   labelElement.className = "feature-backlog-pill-label";
   labelElement.textContent = label;

   const valueElement = document.createElement(isoDate ? "time" : "span");
   valueElement.className = "feature-backlog-pill-value";
   valueElement.textContent = value;
   if (isoDate) {
      valueElement.setAttribute("datetime", isoDate);
      valueElement.title = isoDate;
   }

   pill.append(labelElement, valueElement);
   return pill;
}

function createPillRow(...pills) {
   const row = document.createElement("div");
   row.className = "feature-backlog-meta-row";
   row.append(...pills);
   return row;
}

// Pass 1: [Last reviewed] / [Status | Priority] pills under each feature title
content?.querySelectorAll("p").forEach((paragraph) => {
   if (labelOf(paragraph) !== "status:") return;

   const match = /^Status:\s*(.+?)\.\s+Priority:\s*(.+?)\.?$/i.exec(paragraph.textContent.trim());
   if (!match) return;

   const meta = document.createElement("div");
   meta.className = "feature-backlog-meta";

   const previous = paragraph.previousElementSibling;
   if (labelOf(previous) === "last reviewed:") {
      const isoDate = valueAfterLabel(previous);
      meta.append(createPillRow(
         createPill("Last reviewed", formatRelativeReviewDate(isoDate) ?? isoDate, "reviewed", isoDate)
      ));
      previous.remove();
   }

   meta.append(createPillRow(
      createPill("Status", match[1], "status"),
      createPill("Priority", match[2], "priority")
   ));
   paragraph.replaceWith(meta);
});

// Pass 2: legend table, and any standalone metadata lines
content?.querySelectorAll("p").forEach((paragraph) => {
   const label = labelOf(paragraph);

   if (label === "status convention:" && paragraph.nextElementSibling?.matches("table")) {
      paragraph.nextElementSibling.classList.add("feature-backlog-legend");
      paragraph.style.display = "none";
      return;
   }

   if (label === "last reviewed:") {
      const isoDate = valueAfterLabel(paragraph);
      const relative = formatRelativeReviewDate(isoDate);
      if (!relative) return;

      const meta = document.createElement("div");
      meta.className = "feature-backlog-meta";
      const pills = [createPill("Last reviewed", relative, "reviewed", isoDate)];

      const next = paragraph.nextElementSibling;
      if (labelOf(next) === "estimated tech debt:") {
         pills.push(createPill("Estimated Tech Debt", valueAfterLabel(next), "tech-debt"));
         next.remove();
      }

      meta.append(createPillRow(...pills));
      paragraph.replaceWith(meta);
      return;
   }

   if (label === "estimated tech debt:") {
      const meta = document.createElement("div");
      meta.className = "feature-backlog-meta";
      meta.append(createPillRow(
         createPill("Estimated Tech Debt", valueAfterLabel(paragraph), "tech-debt")
      ));
      paragraph.replaceWith(meta);
   }
});

/* ---------- Feature sections (anchor + h3 + body) ---------- */

// "AVG-001 — Title", "avg-001" and "avg-001-title" all reduce to "avg-001"
function codeOf(text) {
   const match = BACKLOG_CODE_PATTERN.exec(text ?? "");
   return match ? match[1].toLowerCase() : "";
}

function buildFeatureSections() {
   if (!content) return [];

   // If the markdown kept its <a id> anchors, tuck each into its h3
   content.querySelectorAll("a[id]").forEach((anchor) => {
      const block = anchor.closest(".feature-backlog-content > *");
      if (!block) return;

      const heading = block.matches("h3") ? block : block.nextElementSibling;
      if (!heading?.matches("h3")) return;

      if (block !== heading) {
         heading.prepend(anchor);
         if (block !== anchor && !block.children.length && !block.textContent.trim()) block.remove();
      }
   });

   // A feature is any h3 that starts with an ID such as "AVG-001"
   const sections = [];
   Array.from(content.querySelectorAll("h3")).forEach((heading) => {
      const code = codeOf(heading.textContent);
      if (!code) return;

      const section = document.createElement("section");
      section.className = "feature-backlog-feature";
      section.dataset.featureCode = code;
      heading.before(section);

      let node = heading;
      while (node && (node === heading || !node.matches("h1, h2, h3"))) {
         const next = node.nextElementSibling;
         section.append(node);
         node = next;
      }
      sections.push(section);
   });
   return sections;
}

const features = buildFeatureSections();
const featureByCode = new Map(features.map((feature) => [feature.dataset.featureCode, feature]));

function isInView(element) {
   const viewport = main.getBoundingClientRect();
   if (!element.getClientRects().length) return false;
   const rect = element.getBoundingClientRect();
   return rect.bottom > viewport.top && rect.top < viewport.bottom;
}

function visibleFeatureRatio(feature) {
   const viewport = main.getBoundingClientRect();
   const rect = feature.getBoundingClientRect();
   const visibleHeight = Math.max(0, Math.min(rect.bottom, viewport.bottom) - Math.max(rect.top, viewport.top));
   return rect.height ? visibleHeight / rect.height : 0;
}

function featureFor(id) {
   if (!id) return null;
   return document.getElementById(id)?.closest(".feature-backlog-feature")
      ?? featureByCode.get(codeOf(id))
      ?? null;
}

/* ---------- Moving focus box ---------- */

const focusBox = document.createElement("div");
focusBox.className = "backlog-focus-box";
focusBox.setAttribute("aria-hidden", "true");
content?.append(focusBox);

let focusedFeature = null;
let clickedFeature = null;
let lastPointer = { x: -1, y: -1 };

function positionFocusBox(immediate = false) {
   if (!focusedFeature || focusedFeature.hidden) return;

   if (immediate) focusBox.style.transition = "none";
   focusBox.style.top = `${focusedFeature.offsetTop - BACKLOG_FOCUS_BOX_OUTSET.y}px`;
   focusBox.style.left = `${focusedFeature.offsetLeft - BACKLOG_FOCUS_BOX_OUTSET.x}px`;
   focusBox.style.width = `${focusedFeature.offsetWidth + BACKLOG_FOCUS_BOX_OUTSET.x * 2}px`;
   focusBox.style.height = `${focusedFeature.offsetHeight + BACKLOG_FOCUS_BOX_OUTSET.y * 2}px`;
   if (immediate) {
      void focusBox.offsetWidth;
      focusBox.style.transition = "";
   }
}

function setFocusedFeature(feature) {
   if (!main || !feature || !isInView(feature)) {
      focusBox.classList.remove("is-visible");
      focusBox.classList.remove("is-complete");
      focusBox.classList.remove("is-in-progress");
      focusedFeature = null;
      return;
   }

   // Glide only when the previous position is still on screen; otherwise jump
   const canGlide = focusedFeature
      && focusBox.classList.contains("is-visible")
      && isInView(focusedFeature);

   focusedFeature = feature;
   positionFocusBox(!canGlide);
   focusBox.classList.toggle("is-complete", hasCompletedFeature(feature));
   focusBox.classList.toggle("is-in-progress", hasStartedFeature(feature) && !hasCompletedFeature(feature));
   focusBox.classList.add("is-visible");
}

function hasCompletedFeature(feature) {
   if (!feature) return false;
   const checkboxes = Array.from(feature.querySelectorAll('input[type="checkbox"]'));
   return checkboxes.length > 0 && checkboxes.every((checkbox) => checkbox.checked);
}

function hasStartedFeature(feature) {
   const status = feature.querySelector('[data-kind="status"] .feature-backlog-pill-value')
      ?.textContent.trim().toLowerCase();
   return Boolean(status && !["open", "done", "complete", "won't do"].includes(status));
}

content?.addEventListener("change", (event) => {
   const checkbox = event.target;
   if (!(checkbox instanceof HTMLInputElement) || checkbox.type !== "checkbox") return;

   const feature = checkbox.closest(".feature-backlog-feature");
   if (feature && feature === focusedFeature) {
      focusBox.classList.toggle("is-complete", hasCompletedFeature(feature));
      focusBox.classList.toggle("is-in-progress", hasStartedFeature(feature) && !hasCompletedFeature(feature));
   }
});

// Feature spanning the top edge of the viewport, else the first one below it.
function featureAtTop() {
   const viewportTop = main.getBoundingClientRect().top;
   let candidate = null;
   for (const feature of features) {
      if (feature.hidden) continue;
      const rect = feature.getBoundingClientRect();
      if (rect.bottom > viewportTop + 1) {
         candidate = feature;
         break;
      }
   }
   if (!candidate || visibleFeatureRatio(candidate) >= 0.70) return candidate;

   const candidateIndex = features.indexOf(candidate);
   return features.slice(candidateIndex + 1).find((feature) => !feature.hidden) ?? candidate;
}

function syncFocusToScroll() {
   if (!main) return;
   if (clickedFeature && isInView(clickedFeature) && visibleFeatureRatio(clickedFeature) >= 0.70) {
      setFocusedFeature(clickedFeature);
      return;
   }
   clickedFeature = null;
   setFocusedFeature(featureAtTop());
}

content?.addEventListener("mousemove", (event) => {
   if (event.clientX === lastPointer.x && event.clientY === lastPointer.y) return;
   lastPointer = { x: event.clientX, y: event.clientY };

   const feature = event.target.closest?.(".feature-backlog-feature");
   if (!feature) return;

   clickedFeature = null;
   if (feature !== focusedFeature) setFocusedFeature(feature);
});

content?.addEventListener("mouseleave", () => {
   clickedFeature = null;
   syncFocusToScroll();
});

if (content && typeof ResizeObserver === "function") {
   new ResizeObserver(() => positionFocusBox(true)).observe(content);
}

/* ---------- Sidebar active issue ---------- */

const issueLinks = Array.from(document.querySelectorAll(".feature-backlog-issue"));

function keepLinkInSidebarView(link) {
   if (!sidebar) return;
   const top = link.offsetTop;
   const bottom = top + link.offsetHeight;

   if (top < sidebar.scrollTop) {
      sidebar.scrollTop = Math.max(0, top - 8);
   } else if (bottom > sidebar.scrollTop + sidebar.clientHeight) {
      sidebar.scrollTop = bottom - sidebar.clientHeight + 8;
   }
}

function setActiveIssue(activeLink) {
   issueLinks.forEach((link) => link.classList.toggle("is-active", link === activeLink));
   if (activeLink) keepLinkInSidebarView(activeLink);
}

function updateActiveIssue() {
   const activeId = window.location.hash.slice(1);
   issueLinks.forEach((link) => {
      link.classList.toggle("is-active", link.hash.slice(1) === activeId);
   });
}

issueLinks.forEach((link) => {
   link.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      setActiveIssue(link);
      clickedFeature = featureFor(link.hash.slice(1));
      if (window.location.hash !== link.hash) window.history.pushState(null, "", link.hash);
      const featureTop = clickedFeature?.getBoundingClientRect().top ?? issueHeading(link)?.getBoundingClientRect().top;
      if (main && featureTop !== undefined) {
         const top = Math.max(0, main.scrollTop + featureTop - main.getBoundingClientRect().top - 24);
         main.scrollTo({ top, behavior: "smooth" });
      }
      requestAnimationFrame(syncFocusToScroll);
   });
});

content?.addEventListener("click", (event) => {
   const link = event.target.closest?.('a[href^="#"]');
   if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

   const targetId = link.hash.slice(1);
   const target = document.getElementById(targetId);
   if (!target || !content.contains(target) || !main) return;

   event.preventDefault();
   clickedFeature = featureFor(targetId);
   if (window.location.hash !== link.hash) window.history.pushState(null, "", link.hash);
   updateActiveIssue();

   const heading = target.closest("h1, h2, h3") ?? target;
   const top = Math.max(0, main.scrollTop + heading.getBoundingClientRect().top - main.getBoundingClientRect().top - 24);
   main.scrollTo({ top, behavior: "instant" });
   requestAnimationFrame(syncFocusToScroll);
});

window.addEventListener("hashchange", () => {
   updateActiveIssue();
   clickedFeature = featureFor(window.location.hash.slice(1));
   requestAnimationFrame(syncFocusToScroll);
});

updateActiveIssue();
clickedFeature = featureFor(window.location.hash.slice(1));
requestAnimationFrame(syncFocusToScroll);

// Heading element for an issue link (the anchor sits inside the h3)
function issueHeading(link) {
   const id = link.hash.slice(1);
   const target = document.getElementById(id);
   if (target) return target.closest("h1, h2, h3") ?? target.nextElementSibling ?? target;
   return featureFor(id)?.querySelector("h3") ?? null;
}

// If the active issue's heading has scrolled out of view, switch the border
// to the issue whose heading is closest to the top of the content area.
function syncActiveIssueToScroll() {
   const current = issueLinks.find((link) => link.classList.contains("is-active"));
   const currentHeading = current && !current.hidden ? issueHeading(current) : null;
   if (currentHeading && isInView(currentHeading)) return;

   const viewportTop = main.getBoundingClientRect().top;
   let closest = null;
   let closestDistance = Infinity;

   issueLinks.forEach((link) => {
      if (link.hidden) return;
      const heading = issueHeading(link);
      if (!heading || !heading.getClientRects().length) return;
      const distance = Math.abs(heading.getBoundingClientRect().top - viewportTop);
      if (distance < closestDistance) {
         closest = link;
         closestDistance = distance;
      }
   });

   if (closest && closest !== current) setActiveIssue(closest);
   if (!closest && current?.hidden) setActiveIssue(null);
}

if (main) {
   let scrollFrame = null;
   main.addEventListener("scroll", () => {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
         scrollFrame = null;
         if (issueLinks.length) syncActiveIssueToScroll();
         syncFocusToScroll();
      });
   }, { passive: true });
}

/* ---------- Scroll buttons ---------- */

function initSidebarScrollWash() {
   const sidebar = document.querySelector(".feature-backlog-sidebar");
   if (!sidebar) return;

   const washes = {
      top: document.createElement("div"),
      bottom: document.createElement("div"),
   };
   washes.top.className = "feature-backlog-sidebar-wash feature-backlog-sidebar-wash--top";
   washes.bottom.className = "feature-backlog-sidebar-wash feature-backlog-sidebar-wash--bottom";
   document.body.append(washes.top, washes.bottom);

   const update = () => {
      const edgeTolerance = 1;
      const hasScrollAbove = sidebar.scrollTop > edgeTolerance;
      const hasScrollBelow = sidebar.scrollTop + sidebar.clientHeight < sidebar.scrollHeight - edgeTolerance;
      const rect = sidebar.getBoundingClientRect();
      const washHeight = 112;

      washes.top.style.left = `${rect.left}px`;
      washes.top.style.top = `${rect.top}px`;
      washes.top.style.width = `${rect.width}px`;
      washes.top.style.height = `${washHeight}px`;

      washes.bottom.style.left = `${rect.left}px`;
      washes.bottom.style.top = `${rect.bottom - washHeight}px`;
      washes.bottom.style.width = `${rect.width}px`;
      washes.bottom.style.height = `${washHeight}px`;

      washes.top.classList.toggle("is-visible", hasScrollAbove);
      washes.bottom.classList.toggle("is-visible", hasScrollBelow);
   };

   sidebar.addEventListener("scroll", update, { passive: true });
   sidebar.addEventListener("scrollend", update, { passive: true });
   if (typeof ResizeObserver === "function") new ResizeObserver(update).observe(sidebar);
   if (typeof MutationObserver === "function") {
      new MutationObserver(update).observe(sidebar, {
         attributes: true,
         attributeFilter: ["hidden"],
         childList: true,
         subtree: true,
      });
   }
   window.addEventListener("resize", update, { passive: true });
   update();
}

initSidebarScrollWash();

document.querySelectorAll(".feature-backlog-scroll-button").forEach((button) => {
   button.addEventListener("click", () => {
      const target = button.dataset.scrollTarget === "sidebar"
         ? document.querySelector(".feature-backlog-sidebar")
         : document.querySelector(".feature-backlog-main");
      if (!target) return;

      if (button.dataset.scrollDirection === "bottom") {
         target.scrollTo({ top: target.scrollHeight, behavior: "smooth" });
         return;
      }

      if (target === main) {
         const summary = content?.querySelector("#summary");
         if (!summary) return;
         const top = target.scrollTop + summary.getBoundingClientRect().top - target.getBoundingClientRect().top - 24;
         target.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
         return;
      }

      target.scrollTo({ top: 0, behavior: "smooth" });
   });
});

/* ---------- Start filters last: they touch sections, sidebar and focus box ---------- */

initSummaryFilters();
