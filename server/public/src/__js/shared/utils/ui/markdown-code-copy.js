export function initMarkdownCodeCopy(container, options = {}) {
   if (!container) return;

   const buttonClass = options.buttonClass || "markdown-copy-button";

   container.querySelectorAll("pre").forEach((pre) => {
      if (pre.closest(".mermaid-widget-source")) return;

      const code = pre.querySelector("code");
      if (!code || code.classList.contains("language-mermaid")) return;

      if (pre.querySelector(".markdown-copy-button, .readme-copy-button")) return;

      pre.classList.add("markdown-code-block");

      const button = document.createElement("button");
      button.type = "button";
      button.className = `markdown-copy-button ${buttonClass}`.trim();
      button.textContent = "Copy";
      button.setAttribute("aria-label", "Copy code block");
      button.addEventListener("click", async () => {
         try {
            await navigator.clipboard.writeText(code.textContent);
            button.textContent = "Copied";
            window.setTimeout(() => {
               button.textContent = "Copy";
            }, 1600);
         } catch (error) {
            console.error("Unable to copy Markdown code block.", error);
            button.textContent = "Copy failed";
         }
      });

      pre.append(button);
   });
}
