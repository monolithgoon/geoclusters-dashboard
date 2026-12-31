"use strict";

const timeline = document.querySelector(".docs-timeline");
const themeToggle = timeline?.querySelector(".docs-timeline-theme-toggle");

if (timeline && themeToggle) {
   themeToggle.addEventListener("click", () => {
      const isDark = themeToggle.getAttribute("aria-pressed") === "true";
      const nextIsDark = !isDark;

      timeline.dataset.theme = nextIsDark ? "dark" : "light";
      themeToggle.setAttribute("aria-pressed", String(nextIsDark));
      themeToggle.setAttribute(
         "aria-label",
         nextIsDark ? "Light timeline theme" : "Dark timeline theme",
      );
      themeToggle.textContent = nextIsDark ? "Light mode" : "Dark mode";
   });
}
