# Lantern Handoff

**When the network goes dark, the handover lives on.**

A local-first shift handover tool for event crews and facilities teams. Device A writes a task update and shows a QR code that *contains the data itself*. Device B scans it with no internet and stores it. Scanning the same code twice stores it once. If two crews edit the same task offline, both versions are kept and a person resolves them.

Kiroween 2026 · Frankenstein category: offline PWA + optical data transfer + an immutable revision graph.

**Live:** https://lantern-handoff.netlify.app · **Source:** https://github.com/TanChao12/lantern-handoff

![Handover card](docs/screenshots/desktop-1440-share.png)

## What works (each item is tested, see `docs/TEST_REPORT.md`)
- Create and update tasks (title, notes, location, priority, status, operator alias, shift) with validation that keeps your input.
- Every update is a new immutable revision linked to its parent(s). Full history view.
- QR export: canonical JSON envelope `{type, v, revision, digest}` with SHA-256, ≤900 bytes, error correction M. Print card and PNG download.
- QR import from camera (`getUserMedia` + jsQR) or a chosen image. Strict validation, digest check, preview, explicit confirm.
- Duplicate scans are no-ops; same ID with different content is rejected as a collision.
- Conflict detection from graph tips, side-by-side field comparison, merge revision with both parents. Out-of-order arrival flagged as incomplete history. Cycles and cross-task links are rejected.
- Offline: service worker precaches everything; "Ready offline" appears only when the worker controls the page and the shell is cached.
- JSON backup export (not encrypted), fictional demo task, clear-all with confirm, in-app judge guide.
- Kiroween night mode: when the browser goes offline, the header turns to night (moon, stars, bats, a lit jack-o'-lantern) and a banner says the app keeps working. It is decorative, and reduced-motion settings turn it off.
- Served from Netlify with a strict same-origin Content Security Policy. The app makes no third-party requests.

## Architecture
```
src/domain     schema (Zod) · canonical JSON + SHA-256 · revision graph (pure)
src/data       Dexie/IndexedDB repository: transactional dedup, link + cycle checks
src/transfer   envelope codec (size bound before parse) · QR render / pixel decode
src/app,pages  React UI
```
State is derived from the revision graph on every read. There is no separate status table. Details: `.kiro/specs/lantern-handoff/design.md`.

## Run it
```bash
npm ci
npm run dev          # development
npm test             # unit + property tests (Vitest, fast-check)
npm run build        # typecheck + production build with service worker
npm run preview      # serve dist at http://localhost:4173
npx playwright install chromium && npm run test:e2e   # two-context offline E2E
```
Camera and service workers need HTTPS (or `localhost`). Netlify deploys from `netlify.toml` on every push to `main`. `BASE_URL=https://lantern-handoff.netlify.app npm run test:e2e` runs the E2E suite against production.

## Two-device judge test
1. Open https://lantern-handoff.netlify.app on two phones/laptops (or two browser profiles) **while online**. Wait for **Ready offline**.
2. Turn on airplane mode. Reload: the app still opens.
3. Device A: **Create handover** → Save. The QR card appears.
4. Device B: **Receive QR** → **Scan with camera** (or choose a photo/screenshot) → Confirm.
5. Scan again: **Already received**, still 1 revision.
6. Update the task differently on both, exchange the new QR cards: both show **Conflict · 2 versions**. **Review conflict** → pick fields → **Save resolution**. Send the merge QR back; both converge.

## Limitations
- First-ever load needs internet; there is no install without network.
- No encryption or signatures. SHA-256 detects accidental corruption, not tampering. Anyone who sees a QR can read it, so use non-sensitive aliases.
- One revision per QR; no bulk sync. Large histories move one card at a time.
- Browser storage can be evicted under pressure; the app asks for persistent storage when the browser supports it.
- Automated tests use Chromium's offline emulation, which is not physical airplane mode. See `docs/TEST_REPORT.md` for what was verified manually.

## License
MIT. See `LICENSE`. Built with Kiro, see `docs/KIRO_USAGE.md`.
