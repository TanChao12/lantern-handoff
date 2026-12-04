# Structure

- `src/domain/` pure functions only (no DOM, no IndexedDB).
- `src/data/` IndexedDB adapter; all writes go through `Repository`.
- `src/transfer/` envelope codec and QR pixels.
- `src/app/`, `src/pages/`, `src/components/` UI. Styles in `src/styles/app.css` using tokens from `DESIGN.md`.
- `tests/` unit + property tests; `e2e/` Playwright.
- `docs/` evidence and submission material; `.kiro/` specs, steering, hooks, skills (tracked in Git).
