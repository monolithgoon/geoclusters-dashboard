---
description: Keep Markdown-derived HTML pages and code blocks consistent
applyTo: '**/*.{md,js,pug,css,txt,ps1}'
---

# Markdown-rendered HTML page conventions

## Rendering pipeline

Markdown-backed pages are server-rendered, not maintained as separate generated HTML files:

1. Read Markdown in `server/controllers/view-controller.js`.
2. Convert it with `marked` and the page-specific renderer.
3. Pass the sanitized HTML to a Pug view and insert it with `!=`.
4. Use shared browser utilities and styles for reusable presentation behavior.
5. Keep route aliases and navigation in sync with the rendered page.

Do not add page enhancement markup directly to Markdown source. Do not create or edit a corresponding HTML file as a substitute for the shared rendering pipeline.

## Code blocks

Every Markdown-derived HTML page that renders fenced code must provide a copy control for each non-Mermaid `<pre><code>` block:

- Add the copy control to the top-right corner of the containing `<pre>`.
- Keep code text padded so it does not overlap the control.
- Label the control "Copy".
- After a successful copy, temporarily label it "Copied".
- Exclude Mermaid blocks and source containers used by Mermaid widgets.
- Reuse `initMarkdownCodeCopy` from `server/public/src/__js/shared/utils/ui/markdown-code-copy.js`.

Keep code-block styling consistent through `server/public/src/__css/components/docs/markdown-code-block.css`. Page-specific styles may add layout or sizing, but must not remove the relative positioning or top-right copy control.

## Shared presentation

- Markdown pages use the shared readme JavaScript utility for navigation and code enhancement.
- Reusable styles belong in shared CSS entrypoints/components.
- Renderer behavior may be page-specific, but unsafe HTML, links, and images must remain escaped or restricted.
- Heading IDs used by navigation must match the IDs emitted by the renderer.
- `/docs/<page>` and `/docs/<page>.html` routes must stay aligned.
- Runtime diagrams remain before architecture diagrams per the diagram-flowchart-order instruction.

## When creating or updating a Markdown-backed page

1. Update the Markdown source and matching page narrative.
2. Update the view controller, Pug view, route, and navigation data as needed.
3. Load the shared Markdown JavaScript and CSS components.
4. Reuse page-specific specialized behavior only where it is genuinely unique.
5. Run `npm run validate:markdown-pages`.
6. Verify both `/docs/<page>` and `/docs/<page>.html`, or the page's configured route and alias.
