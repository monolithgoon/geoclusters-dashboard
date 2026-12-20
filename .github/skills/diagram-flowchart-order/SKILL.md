---
name: diagram-flowchart-order
description: Use when creating or updating runtime and architecture Mermaid flowcharts in Markdown, watcher scripts, or automation prompts.
---

# Diagram Flowchart Order

For any Markdown document or documentation section that contains both runtime and architecture flowcharts, always put the runtime flowchart first and the architecture flowchart second.

## Procedure

1. Identify every runtime and architecture Mermaid flowchart in the document or generated output.
2. Move or generate the runtime flowchart before the architecture flowchart.
3. Preserve headings and diagram content while changing only the order.
4. For generated content, update the source generator or synchronization script so future runs preserve the rule.
5. For watchers and automation prompts, add or preserve an explicit runtime-before-architecture requirement.

## Example

Correct order:

1. `Runtime request flow` heading and Mermaid diagram
2. `High-level architecture` heading and Mermaid diagram

Do not place "Architecture" before "Runtime" in combined documents.
