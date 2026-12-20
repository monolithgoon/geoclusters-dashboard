---
name: markdown-html-consistency
description: Use when creating or updating Markdown-derived HTML pages, Markdown renderers, code blocks, or shared documentation styles.
---

# Markdown HTML Consistency

When creating or changing a Markdown-backed page:

1. Identify the Markdown source and its route.
2. Update `server/controllers/view-controller.js` for reading, rendering, navigation, and sanitization.
3. Update or reuse the matching Pug view and route alias.
4. Load shared Markdown JavaScript and CSS rather than duplicating copy-button or code-block behavior.
5. Ensure every non-Mermaid fenced code block receives `initMarkdownCodeCopy`.
6. Keep navigation heading IDs aligned with renderer heading IDs.
7. Preserve runtime-before-architecture order for combined diagram documents.
8. Run `npm run validate:markdown-pages`.
9. Verify the rendered route and `.html` alias when applicable.

Do not treat generated HTML as a source file. Markdown content and server-side/Pug rendering remain the source of truth.
