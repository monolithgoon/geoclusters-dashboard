---
description: Keep runtime and architecture flowcharts in the correct presentation order
applyTo: '**/*.{md,ps1,txt,js,pug}'
---

# Diagram documentation conventions

When a Markdown document or rendered documentation section contains both runtime and architecture flowcharts:

1. Place and render the runtime flowchart first.
2. Place and render the architecture flowchart second.

Correct:

1. `Runtime request flow` heading and Mermaid diagram
2. `High-level architecture` heading and Mermaid diagram

Incorrect: an architecture section or architecture diagram appearing before the runtime section or diagram.

Apply this rule to generated Markdown, README synchronization scripts, Mermaid watcher prompts/scripts, and automation prompts. When updating only one diagram, preserve or restore the surrounding document's runtime-before-architecture order.

Keep `documentation/diagram-watchers.md` aligned with `package.json` watcher commands and the PowerShell watcher defaults. Run `npm run validate:diagram-watchers` after changing watcher scripts or their npm commands; `npm run test:diagram-watch` also runs this documentation check.

## Keep diagram narratives in sync

When adding or changing a controller diagram:

1. Add or update its explanatory natural-language narrative in `DIAGRAMS.md`.
2. Add or update the matching narrative in the frontend or backend diagram page, as appropriate. The current view data is supplied by `server/controllers/view-controller.js` and rendered by `server/views/diagrams.pug`.
3. Keep the Markdown and HTML narratives aligned so users get the same context in both places. Include a controller-level summary and descriptions for its runtime overview, runtime detail, and architecture views; explain what each view covers without repeating the same text.
4. Verify the prose is rendered on the corresponding `/docs/diagrams/frontend.html` or `/docs/diagrams/backend.html` route, not only present in the Markdown source.
