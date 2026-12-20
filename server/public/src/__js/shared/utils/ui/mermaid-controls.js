export const MERMAID_SIZES = {
   compact: "220px",
   standard: "360px",
   large: "540px",
};

export function initMermaidControls(diagram, sizeSelect, zoomOut, zoomIn, zoomReset) {
   let zoom = 0.75;

   const applySize = () => {
      const fullSize = sizeSelect.value === "full";
      diagram.style.height = fullSize ? "auto" : MERMAID_SIZES[sizeSelect.value];
      diagram.style.maxHeight = fullSize ? "none" : "";
      diagram.style.resize = fullSize ? "none" : "";
   };

   const applyZoom = () => {
      const svg = diagram.querySelector("svg");
      if (!svg) return;
      svg.style.width = `${zoom * 100}%`;
      svg.style.maxWidth = "none";
      svg.style.height = "auto";
   };

   applySize();
   applyZoom();
   sizeSelect.addEventListener("change", applySize);
   zoomOut.addEventListener("click", () => {
      zoom = Math.max(0.5, Math.round((zoom - 0.25) * 100) / 100);
      applyZoom();
   });
   zoomIn.addEventListener("click", () => {
      zoom = Math.min(3, Math.round((zoom + 0.25) * 100) / 100);
      applyZoom();
   });
   zoomReset.addEventListener("click", () => {
      zoom = 1;
      diagram.scrollTo({ left: 0, top: 0 });
      applyZoom();
   });

   let pointer = null;
   diagram.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || !diagram.querySelector("svg")) return;
      pointer = {
         id: event.pointerId,
         x: event.clientX,
         y: event.clientY,
         left: diagram.scrollLeft,
         top: diagram.scrollTop,
      };
      diagram.setPointerCapture(event.pointerId);
      diagram.classList.add("is-panning");
   });
   diagram.addEventListener("pointermove", (event) => {
      if (!pointer || event.pointerId !== pointer.id) return;
      diagram.scrollLeft = pointer.left - (event.clientX - pointer.x);
      diagram.scrollTop = pointer.top - (event.clientY - pointer.y);
   });
   const stopPanning = (event) => {
      if (!pointer || event.pointerId !== pointer.id) return;
      pointer = null;
      diagram.classList.remove("is-panning");
   };
   diagram.addEventListener("pointerup", stopPanning);
   diagram.addEventListener("pointercancel", stopPanning);

   const svgObserver = new MutationObserver(() => {
      if (!diagram.querySelector("svg")) return;
      applyZoom();
      svgObserver.disconnect();
   });
   svgObserver.observe(diagram, { childList: true, subtree: true });
}
