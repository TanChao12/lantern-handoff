---
name: qa-browser-verification
description: Use when writing tests or changing UI; defines what counts as verified.
---

# qa-browser-verification

- Run focused tests first (`npx vitest run tests/<file>`), full suite at milestones.
- Browser checks use the existing Playwright setup (`npm run test:e2e`) against the production preview.
- Check 390px and 1440px: no horizontal overflow, QR readable, focus visible, 44px targets.
- Cover camera-denied fallback, empty state, error state.
- Record actual pass/fail counts and limits in `docs/TEST_REPORT.md`. Never report a check you did not run.
