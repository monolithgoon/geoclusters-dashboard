---
description: Standards for creating and editing Mermaid diagrams
applyTo: '**/*.{mmd,md,ps1,js,pug}'
---

# Mermaid diagram standards

Apply these rules whenever you create or edit a Mermaid diagram.

## Hard rules

- Never change the logic of an existing diagram. Preserve the same nodes, edges, and edge labels unless the user asks for a logic change. Presentation changes are allowed.
- If you spot a likely bug or inconsistency in the logic, such as a missing guard, an undefined value, or an unreachable branch, do not fix it in the diagram. List it after the code block under "Things to check".
- Do not use `linkStyle` with numeric indexes. They break when edges change.

## Node labels

- Format: `ID["<b>functionName</b><br/>Short description"]`
- State a file path once, in a `%%` comment at the top. Never repeat it in every node.
- Keep descriptions under 8 words per line. Use `<br/>` to break lines.
- Use sentence case. Do not add trailing periods.
- Decisions are questions ending in `?`. Branch labels are `yes` / `no` or the actual condition value.

## Shapes

- `[ ]` function or work step
- `{ }` decision
- `([ ])` start, end, event, or pill-shaped guard
- `{{ }}` idle or waiting hub
- `[( )]` data store, cache, database, or localStorage

## Colors

Use `classDef` and `class`. Use a maximum of 4 roles plus gray. Add a one-line legend as a `%%` comment at the top.

| Role | Fill | Stroke | Text |
|---|---|---|---|
| Work (default) | #EFEFEF | #5E5E5E | #2C2C2C |
| User action or entry | #FAEEDA | #854F0B | #633806 |
| Decision | #EEEDFE | #534AB7 | #3C3489 |
| State, store, shared step | #E1F5EE | #0F6E56 | #085041 |
| Error or denied | #FAECE7 | #993C1D | #712B13 |

For architecture diagrams, use color for status instead: gray = current, teal = target, amber = both.

## Structure

- Group related steps into numbered subgraphs: `subgraph Name["1. Short title"]`.
- Style subgraphs with `style Name fill:none,stroke:#999,stroke-dasharray:4 3`.
- Declare every node inside its subgraph. Put all edges below, grouped by section with `%%` comments. This prevents Mermaid from pulling shared nodes into the wrong group.
- For architecture diagrams, use `direction TB` inside the main subgraph while the overall chart stays `LR`.

## Reducing edge clutter

- If 3 or more flows repeat the same sequence, extract one shared node and point to it. Put the optional guard in italics inside the node, for example `<i>skipped if body missing</i>`.
- If many failed guards return to the same place, send them to one sink node (`NOOP(["Nothing to do"])`) with a single dotted edge onward.
- Merge consecutive guards that are a pure OR into one decision, and list the conditions in its label.
- Delete nodes that do nothing, such as "render complete" followed by an edge to the next node.
- Use solid edges for control flow and dotted edges (`-.->`) for returns to idle, reads, resets, and migration paths.
- Label every fan-out edge (`click`, `popup`, `reads`, `HTML`).

## Output format

1. The Mermaid code block.
2. "What changed" as a short bullet list, only if you edited an existing diagram.
3. "Things to check" as a short bullet list, only if you found logic issues.

Do not add an intro or summary paragraph.

## Skeleton

```mermaid
flowchart TD
   %% Legend: amber = action, purple = decision, gray = work, teal = state
   %% File: path/to/file.js (stated once)

   subgraph Group["1. Group title"]
      A(["<b>Trigger</b>"])
      B["<b>functionName</b><br/>What it does"]
      C{"Condition?"}
      D[("Store")]
   end

   A --> B --> C
   C -->|yes| D
   C -->|no| B

   classDef fn fill:#EFEFEF,stroke:#5E5E5E,color:#2C2C2C
   classDef action fill:#FAEEDA,stroke:#854F0B,color:#633806
   classDef decision fill:#EEEDFE,stroke:#534AB7,color:#3C3489
   classDef state fill:#E1F5EE,stroke:#0F6E56,color:#085041
   classDef error fill:#FAECE7,stroke:#993C1D,color:#712B13

   class B fn
   class A action
   class C decision
   class D state

   style Group fill:none,stroke:#999,stroke-dasharray:4 3
```
