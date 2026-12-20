const COLLAPSIBLE_LINE_THRESHOLD = 15;

const languageLabels = {
   bash: "Shell",
   javascript: "JavaScript",
   js: "JavaScript",
   json: "JSON",
   markdown: "Markdown",
   mermaid: "Mermaid",
   shell: "Shell",
   typescript: "TypeScript",
   ts: "TypeScript",
};

function getLanguageLabel(code) {
   const languageClass = Array.from(code.classList)
      .find((className) => className.startsWith("language-"));
   const language = languageClass?.slice("language-".length).toLowerCase();

   return languageLabels[language] ?? "Code";
}

export function initCollapsibleCodeBlocks(content, className) {
   if (!content) return;

   content.querySelectorAll("pre > code").forEach((code) => {
      const pre = code.parentElement;
      if (!pre || pre.closest("details") || code.classList.contains("language-mermaid")) return;

      const lineCount = code.textContent.split("\n").length;
      if (lineCount <= COLLAPSIBLE_LINE_THRESHOLD) return;

      const details = document.createElement("details");
      details.className = className;
      const language = Array.from(code.classList)
         .find((className) => className.startsWith("language-"))
         ?.slice("language-".length)
         .toLowerCase();
      details.open = language === "javascript" || language === "js";

      const summary = document.createElement("summary");
      summary.textContent = `${getLanguageLabel(code)} code · ${lineCount} lines`;

      pre.replaceWith(details);
      details.append(summary, pre);
   });
}
