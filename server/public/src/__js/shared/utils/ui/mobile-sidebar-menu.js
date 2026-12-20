export function initMobileSidebarMenu({
   pageSelector,
   sidebarSelector,
   toggleSelector,
   backdropSelector,
   desktopCollapsible = false,
   breakpoint = 760,
}) {
   const page = document.querySelector(pageSelector);
   const sidebar = document.querySelector(sidebarSelector);
   const toggle = document.querySelector(toggleSelector);
   const backdrop = document.querySelector(backdropSelector);
   if (!page || !sidebar || !toggle || !backdrop) return;

   const mediaQuery = window.matchMedia(`(max-width: ${breakpoint}px)`);
   let wasOpen = false;
   let desktopCollapsed = false;

   const setMobileOpen = (open, restoreFocus = false) => {
      if (!mediaQuery.matches) return;
      const shouldOpen = Boolean(open);

      sidebar.classList.toggle("is-open", shouldOpen);
      toggle.setAttribute("aria-expanded", String(shouldOpen));
      toggle.setAttribute("aria-label", shouldOpen ? "Close navigation" : "Open navigation");
      toggle.title = shouldOpen ? "Close navigation" : "Open navigation";
      sidebar.setAttribute("aria-hidden", String(!shouldOpen));
      sidebar.toggleAttribute("inert", !shouldOpen);
      backdrop.hidden = !shouldOpen;

      if (shouldOpen) {
         wasOpen = true;
         const firstLink = sidebar.querySelector("a[href]");
         firstLink?.focus();
      } else if (restoreFocus && wasOpen) {
         toggle.focus();
      }

      if (!shouldOpen) wasOpen = false;
   };

   const setDesktopCollapsed = (collapsed) => {
      if (mediaQuery.matches || !desktopCollapsible) return;
      desktopCollapsed = Boolean(collapsed);
      page.classList.toggle("is-sidebar-collapsed", desktopCollapsed);
      sidebar.classList.toggle("is-collapsed", desktopCollapsed);
      sidebar.setAttribute("aria-hidden", String(desktopCollapsed));
      sidebar.toggleAttribute("inert", desktopCollapsed);
      toggle.setAttribute("aria-expanded", String(!desktopCollapsed));
      toggle.setAttribute("aria-label", desktopCollapsed ? "Open navigation" : "Collapse navigation");
      toggle.title = desktopCollapsed ? "Open navigation" : "Collapse navigation";
      backdrop.hidden = true;
   };

   toggle.addEventListener("click", () => {
      if (mediaQuery.matches) {
         setMobileOpen(toggle.getAttribute("aria-expanded") !== "true");
      } else if (desktopCollapsible) {
         setDesktopCollapsed(!desktopCollapsed);
      }
   });

   backdrop.addEventListener("click", () => setMobileOpen(false, true));
   sidebar.addEventListener("click", (event) => {
      if (event.target.closest("a[href]")) setMobileOpen(false);
   });

   document.addEventListener("keydown", (event) => {
      if (mediaQuery.matches && event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
         setMobileOpen(false, true);
      }
   });

   const handleBreakpointChange = () => {
      if (mediaQuery.matches) {
         page.classList.remove("is-sidebar-collapsed");
         sidebar.classList.remove("is-collapsed");
         setMobileOpen(false);
      } else {
         page.classList.remove("is-sidebar-collapsed");
         sidebar.classList.remove("is-open", "is-collapsed");
         sidebar.setAttribute("aria-hidden", "false");
         sidebar.removeAttribute("inert");
         backdrop.hidden = true;
         desktopCollapsed = false;
         if (desktopCollapsible) setDesktopCollapsed(false);
      }
   };
   mediaQuery.addEventListener?.("change", handleBreakpointChange);
   window.addEventListener("resize", handleBreakpointChange, { passive: true });

   if (mediaQuery.matches) setMobileOpen(false);
   else if (desktopCollapsible) setDesktopCollapsed(false);
}
