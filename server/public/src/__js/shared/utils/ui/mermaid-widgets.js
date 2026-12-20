import { initMermaidControls } from "./mermaid-controls.js";

const SIZE_OPTIONS = [
   ["compact", "Compact"],
   ["standard", "Standard"],
   ["large", "Large"],
   ["full", "Full diagram"],
];

export async function renderMermaidDiagrams(content, idPrefix) {
   const codeBlocks = Array.from(content?.querySelectorAll("pre > code.language-mermaid") ?? []);
   if (!codeBlocks.length) return;

   let mermaid;
   try {
      const mermaidModule = await import("https://cdn.jsdelivr.net/npm/mermaid@12/dist/mermaid.esm.min.mjs");
      mermaid = mermaidModule.default;
      if (!mermaid?.initialize || !mermaid.render) {
         throw new Error("The Mermaid CDN module did not expose the expected API.");
      }
      mermaid.initialize({
         startOnLoad: false,
         securityLevel: "strict",
      });
   } catch (error) {
      console.error("Unable to load Mermaid from the CDN.", error);
   }

   codeBlocks.forEach((code, index) => {
      const source = code.textContent;
      const originalPre = code.parentElement;
      if (!originalPre?.parentElement) return;

      const frame = document.createElement("figure");
      frame.className = "mermaid-widget";

      const caption = document.createElement("figcaption");
      const captionLabel = document.createElement("span");
      captionLabel.textContent = "Diagram";

      const controls = document.createElement("div");
      controls.className = "mermaid-widget-controls";
      controls.setAttribute("aria-label", "Diagram controls");

      const sizeSelect = document.createElement("select");
      sizeSelect.setAttribute("aria-label", "Diagram height");
      SIZE_OPTIONS.forEach(([value, label]) => {
         sizeSelect.add(new Option(label, value));
      });
      sizeSelect.value = "standard";

      const zoomOut = createMermaidControl("Zoom out", createMermaidIcon("minus"), "mermaid-widget-zoom");
      const zoomIn = createMermaidControl("Zoom in", createMermaidIcon("plus"), "mermaid-widget-zoom");
      const zoomReset = createMermaidControl("Reset zoom", "Reset", "mermaid-widget-reset");
      const fullscreenButton = createMermaidControl(
         "Open diagram fullscreen",
         createMermaidIcon("expand"),
         "mermaid-widget-fullscreen"
      );
      const fullscreenStatus = document.createElement("span");
      fullscreenStatus.className = "mermaid-widget-fullscreen-status";
      fullscreenStatus.setAttribute("role", "status");
      fullscreenStatus.hidden = true;

      const sizeControl = document.createElement("div");
      sizeControl.className = "mermaid-widget-size";
      sizeControl.append(sizeSelect, createMermaidIcon("chevron"));
      controls.append(sizeControl, zoomOut, zoomIn, zoomReset, fullscreenButton, fullscreenStatus);
      caption.append(captionLabel, controls);

      const diagram = document.createElement("div");
      diagram.className = "mermaid-widget-render";
      diagram.setAttribute("role", "img");
      diagram.setAttribute("aria-label", "Mermaid diagram");
      initMermaidControls(diagram, sizeSelect, zoomOut, zoomIn, zoomReset);

      const sourceDetails = document.createElement("details");
      sourceDetails.className = "mermaid-widget-source";
      const sourceSummary = document.createElement("summary");
      sourceSummary.textContent = "View Mermaid source";

      frame.append(caption, diagram, sourceDetails);
      originalPre.replaceWith(frame);
      sourceDetails.append(sourceSummary, originalPre);

      initFullscreenControl(frame, fullscreenButton, fullscreenStatus);

      if (!mermaid) {
         showMermaidError(diagram, "Diagram rendering is unavailable because Mermaid could not be loaded.");
         sourceDetails.open = true;
         return;
      }

      Promise.resolve()
         .then(() => mermaid.render(`${idPrefix}-mermaid-${index}`, source))
         .then(({ svg }) => {
            diagram.innerHTML = svg;
         })
         .catch((error) => {
            console.error(`Unable to render Mermaid diagram ${index + 1}.`, error);
            showMermaidError(diagram, "This diagram could not be rendered. Its source is available below.");
            sourceDetails.open = true;
         });
   });
}

function initFullscreenControl(frame, button, status) {
   const supported = Boolean(
      document.fullscreenEnabled
      && typeof frame.requestFullscreen === "function"
      && typeof document.exitFullscreen === "function"
   );
   button.disabled = !supported;
   if (!supported) {
      button.title = "Fullscreen is not supported by this browser.";
      status.textContent = "Fullscreen is not supported by this browser.";
      return;
   }

   const updateLabel = () => {
      const isFullscreen = document.fullscreenElement === frame;
      const label = isFullscreen ? "Exit diagram fullscreen" : "Open diagram fullscreen";
      button.setAttribute("aria-label", label);
      button.title = label;
      button.replaceChildren(createMermaidIcon(isFullscreen ? "compress" : "expand"));
   };

   button.addEventListener("click", async () => {
      status.hidden = true;
      status.textContent = "";
      try {
         if (document.fullscreenElement === frame) {
            await document.exitFullscreen();
         } else {
            await frame.requestFullscreen();
         }
      } catch (error) {
         console.error("Unable to toggle fullscreen for the diagram.", error);
         status.textContent = "Fullscreen could not be opened. Check your browser permissions.";
         status.hidden = false;
      }
   });
   document.addEventListener("fullscreenchange", updateLabel);
}

function createMermaidIcon(kind) {
   const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
   svg.classList.add("mermaid-widget-control-icon");
   svg.setAttribute("viewBox", "0 0 16 16");
   svg.setAttribute("aria-hidden", "true");
   svg.setAttribute("focusable", "false");

   const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
   path.setAttribute("d", {
      minus: "M3 8h10",
      plus: "M3 8h10M8 3v10",
      chevron: "M2 5 8 11 14 5",
      expand: "M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4",
      compress: "M2 6h4V2M10 2v4h4M14 10h-4v4M6 14v-4H2",
   }[kind]);
   svg.append(path);
   return svg;
}

function createMermaidControl(label, content, modifier) {
   const button = document.createElement("button");
   button.type = "button";
   button.className = `mermaid-widget-button ${modifier}`;
   button.setAttribute("aria-label", label);
   button.title = label;
   if (typeof content === "string") button.textContent = content;
   else button.append(content);
   return button;
}

function showMermaidError(container, message) {
   const notice = document.createElement("p");
   notice.className = "mermaid-widget-error";
   notice.setAttribute("role", "status");
   notice.textContent = message;
   container.replaceChildren(notice);
}
