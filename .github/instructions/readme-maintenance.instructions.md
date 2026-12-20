---
description: Maintain README status and factual claims against implemented code and architecture decisions
applyTo: 'README.md'
---

# README maintenance

For every README review, inspect `README.md`, the relevant project source and tests, and `documentation/architecture-decisions.md`.

- Check the README for contradictions with accepted or proposed architecture decisions. Preserve the distinction in the architecture register between current behavior and target design.
- Do not present an ADR target directory, module, migration, or persistence proposal as implemented unless source and tests directly support it.
- Do not mark an item Done solely because files changed or because an ADR accepts the design. Acceptance criteria require concrete source or test evidence.
- Update only feature/status markers, checklists, the last-reviewed date, and concise evidence. Fix factual claims only when source or tests directly contradict them, and quote the evidence.
- Leave browser-only behavior as Needs verification and state exactly what remains to be checked.
