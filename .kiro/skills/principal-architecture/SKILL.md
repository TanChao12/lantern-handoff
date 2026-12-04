---
name: principal-architecture
description: Use when planning or changing module boundaries, data model, or dependencies in Lantern Handoff.
---

# principal-architecture

- Keep `src/domain` pure: no DOM, IndexedDB, or React imports.
- Persistence and QR are adapters (`src/data`, `src/transfer`); UI calls them, never reimplements them.
- State explicit invariants before code: immutable revisions, digest over canonical bytes, DAG per task, no timestamp winner.
- Strict TypeScript; no `any` in domain.
- Smallest dependency surface. Adding a package needs a one-line reason in `.kiro/specs/lantern-handoff/design.md`.
- Prefer reversible decisions; write one short ADR bullet per significant tradeoff in design.md.
