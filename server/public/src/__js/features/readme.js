import { renderMermaidDiagrams } from "../shared/utils/ui/mermaid-widgets.js";
import { initMobileSidebarMenu } from "../shared/utils/ui/mobile-sidebar-menu.js";
import { initMarkdownCodeCopy } from "../shared/utils/ui/markdown-code-copy.js";

const content = document.querySelector(".readme-content");
const main = document.querySelector(".readme-main");
const sidebar = document.querySelector(".readme-sidebar");
const navLinks = Array.from(document.querySelectorAll(".readme-section"));

initMobileSidebarMenu({
   pageSelector: ".readme-page",
   sidebarSelector: ".readme-sidebar",
   toggleSelector: ".readme-menu-toggle",
   backdropSelector: ".readme-sidebar-backdrop",
   desktopCollapsible: Boolean(document.querySelector(".diagrams-page")),
});

document.querySelectorAll(".readme-scroll-button").forEach((button) => {
   button.addEventListener("click", () => {
      const target = button.dataset.scrollTarget === "sidebar" ? sidebar : main;
      if (!target) return;
      target.scrollTo({
         top: button.dataset.scrollDirection === "bottom" ? target.scrollHeight : 0,
         behavior: "smooth",
      });
   });
});

navLinks.forEach((link) => {
   link.addEventListener("click", () => {
      navLinks.forEach((item) => item.classList.remove("is-active"));
      link.classList.add("is-active");
   });
});

const headings = content
   ? Array.from(content.querySelectorAll("h2[id], h3[id]"))
   : [];

if (main && headings.length) {
   main.addEventListener("scroll", () => {
      const marker = main.scrollTop + 120;
      let activeId = headings[0].id;
      headings.forEach((heading) => {
         if (heading.offsetTop <= marker) activeId = heading.id;
      });
      navLinks.forEach((link) => {
         link.classList.toggle("is-active", link.getAttribute("href") === `#${activeId}`);
      });
   }, { passive: true });
}

function markKeyFeaturesList() {
   const keyFeaturesHeading = Array.from(content?.querySelectorAll("h2") ?? [])
      .find((heading) => heading.textContent.trim().toLowerCase() === "key features");
   if (!keyFeaturesHeading) return;

   const featureList = keyFeaturesHeading.nextElementSibling;
   if (!featureList?.matches("ul")) return;
   featureList.classList.add("readme-feature-list");

   featureList.querySelectorAll(":scope > li").forEach((item) => {
      const checkbox = item.querySelector(":scope > .xbox");
      if (!checkbox || item.querySelector(":scope > .readme-feature-copy")) return;

      const copy = document.createElement("span");
      copy.className = "readme-feature-copy";
      let sibling = checkbox.nextSibling;
      while (sibling) {
         const next = sibling.nextSibling;
         copy.append(sibling);
         sibling = next;
      }
      item.append(copy);
   });
}

markKeyFeaturesList();

function createScreenshotGallery() {
   if (!content) return;

   const screenshotsHeading = Array.from(content.querySelectorAll("h2"))
      .find((heading) => heading.textContent.trim().toLowerCase() === "screenshots");
   if (!screenshotsHeading) return;

   const description = screenshotsHeading.nextElementSibling;
   if (description?.tagName === "P") description.className = "readme-screenshots-description";

   const sections = [
      { heading: "Current dashboard", label: "Current dashboard" },
      { heading: "Historical prototypes", label: "Historical prototypes" },
   ];

   sections.forEach(({ heading: headingText, label }) => {
      const heading = Array.from(content.querySelectorAll("h3"))
         .find((item) => item.textContent.trim().toLowerCase() === headingText.toLowerCase());
      if (!heading) return;

      const section = document.createElement("section");
      section.className = "readme-gallery-section";

      const controls = document.createElement("div");
      controls.className = "readme-gallery-controls";
      const title = document.createElement("span");
      title.textContent = label;

      const actions = document.createElement("div");
      actions.className = "readme-gallery-actions";
      const previous = document.createElement("button");
      previous.type = "button";
      previous.className = "readme-gallery-button";
      previous.setAttribute("aria-label", `Previous ${label} screenshot`);
      previous.textContent = "‹";
      const next = document.createElement("button");
      next.type = "button";
      next.className = "readme-gallery-button";
      next.setAttribute("aria-label", `Next ${label} screenshot`);
      next.textContent = "›";
      actions.append(previous, next);
      controls.append(title, actions);

      const track = document.createElement("div");
      track.className = "readme-gallery-track";
      section.append(controls, track);
      let sibling = heading.nextElementSibling;
      heading.replaceWith(section);

      while (sibling && !["H2", "H3"].includes(sibling.tagName)) {
         const nextSibling = sibling.nextElementSibling;
         if (sibling.tagName === "P" && sibling.querySelector("img")) {
            sibling.className = "readme-gallery-item";
            track.append(sibling);
         } else {
            sibling.remove();
         }
         sibling = nextSibling;
      }

      const scrollGallery = (direction) => {
         track.scrollBy({
            left: direction * Math.max(track.clientWidth * 0.7, 260),
            behavior: "smooth",
         });
      };
      previous.addEventListener("click", () => scrollGallery(-1));
      next.addEventListener("click", () => scrollGallery(1));
   });
}

createScreenshotGallery();

const isDecisionsPage = Boolean(document.querySelector(".decisions-page"));
renderMermaidDiagrams(isDecisionsPage ? main : content, isDecisionsPage ? "decisions" : "readme");
initMarkdownCodeCopy(content, { buttonClass: "readme-copy-button" });
