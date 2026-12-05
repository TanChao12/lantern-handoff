# Test report

Environment: Windows, Node v24.22.0, npm 11.19.1. Initial run 2026-12-04 19:22 UTC (Playwright 1.49); release rerun 2026-12-04 23:50 UTC after security upgrades (zod 4.6.7, Vitest 5.1.2, Playwright 1.65.2).

## Commands and results
| Command | Result |
|---|---|
| `npm test` (`vitest run`) | **21 passed / 21** (2 files; 20 before the Zod advisory regression test was added) |
| `npm run typecheck` (`tsc --noEmit`) | exit 0 |
| `npm run build` | built; PWA precache 8 entries (~531 KiB) |
| `npm run test:e2e` (Playwright vs `vite preview`) | **5 passed / 5** with the production CSP applied in preview (2026-12-05 00:30 UTC, commit 15fdc75) |
| `BASE_URL=https://lantern-handoff.netlify.app npm run test:e2e` | **5 passed / 5 against the live HTTPS site** (2026-12-05 ~00:40 UTC, deploy of 15fdc75) |

## Bug found by tests
`tests/codec.test.ts › decodes a payload at the 900-byte limit` failed at first: QR rendered with `width: 560` gives non-integer pixels per module (113–117 modules), and jsQR returned `null`. Probing showed integer scales (6, 8) decode. Fix: render with `scale: 8` (`src/transfer/qr.ts`). Test now passes.

## Requirement → test map
| Req | Evidence |
|---|---|
| R1 validation, input kept | Zod `SnapshotSchema`; codec rejection cases (empty title, bad enum); form shows field errors (manual + E2E create path) |
| R3 immutable revisions, history | repository: linear edit; E2E "Revision history (4)" |
| R4.1 canonical + digest | property: key-order invariance; parent-order digest equality |
| R4.2 900-byte bound, no truncation | unit: over-limit encode rejected; oversize decode rejected |
| R4.3 real QR pixels | unit: PNG → jsQR for typical payload and **at the 900-byte limit**; E2E imports the app's own rendered PNG |
| R5.2 strict validation | unit: 11 malformed cases (not JSON, oversize, v=2, wrong type, extra field, bad UUID, self-parent, 3 parents, bad enum, empty title, empty) + digest mismatch |
| R5.1 camera-denied fallback | E2E 390px: no camera permission → "Camera unavailable…" message shown |
| R5 non-QR image | E2E: SVG upload → "Not imported", 0 records |
| R6.1 dedup | unit: double import = 1; **8 concurrent imports = 1 created**; property: k imports = 1; E2E: repeat PNG import → "Already received", IndexedDB count 1 |
| R6.2 collision | unit: same ID, different digest → `collision`, stored row unchanged |
| R7.1/7.4 conflict + merge | unit: siblings → 2 tips; merge → 1 tip, 4 revisions kept; 3 branches → pairwise merge leaves 2 tips; E2E: conflict on both devices, field-level resolution on B, merge QR converges A |
| R7.2/7.5 out-of-order | unit: descendant first → incomplete with missing parent; late ancestor → complete, tip unchanged |
| R7.3 cross-task / cycles | unit: cross-task parent rejected; reverse-direction cross-task rejected; cycle closed by late import rejected, count unchanged |
| R7 convergence | property: 25 random permutations of a 6-revision DAG → identical tips, no lost revisions |
| Store unchanged on reject | property: 20 junk revision IDs rejected, count stays 1 |
| R8 offline | E2E: both contexts reach "Ready offline", `setOffline(true)` + reload renders app, data survives offline reload; console/page errors asserted empty |
| R9 responsive / keyboard | E2E: 390px no horizontal overflow (dashboard + share); first Tab focuses skip link at 1440px; screenshots in `docs/screenshots/` |

## Live production verification (https://lantern-handoff.netlify.app)
- HTTPS with HSTS. `/`, `sw.js` and `manifest.webmanifest` are served `no-cache`. All 8 precache entries return 200.
- Headers present: CSP (same-origin only), `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(self)`.
- Network origins requested while loading and using the app: only `lantern-handoff.netlify.app`. No CDN, fonts or telemetry.
- The full E2E suite passed against the live site: offline readiness, emulated offline reload, QR PNG create and import across two isolated contexts, duplicate suppression, conflict detection and field-level resolution, persistence, the 390px layout, the camera-denied fallback, and the night theme with reduced motion.
- **Found on live, not locally:** Netlify injects its own badge script (`/.netlify/scripts/hud`, rendered in an `about:srcdoc` iframe) into hosted pages. Our CSP blocks its inline code, and it fails to load offline, which produced console errors. It is not app code and does not affect app behaviour. The E2E console check now ignores only that source; all other console errors still fail the test.
- Kiroween night mode: `html[data-net]` switches on offline and online; `animation-name` is `twinkle` normally and `none` under `prefers-reduced-motion`.
## Scope notes and limits
- Unit tests use Dexie on **fake-indexeddb** in Node. Real browser IndexedDB is exercised only by the E2E test.
- Offline = Chromium **emulated** offline (`context.setOffline`), not physical airplane mode.
- **Not yet verified:** physical two-device airplane-mode test; live camera scanning of a real code (only the denied path is automated); print output on paper; Safari/Firefox.
- Visual check: I reviewed the 390px dashboard and 1440px share screenshots myself. No automated contrast audit was run.

## Dependency audit (release, 2026-12-04 23:50 UTC)
- **GHSA-mrhx-c7xc-m3w5 (zod <4.6.6, high, CWE-770):** collecting validation issues for every failing element of a large array can exhaust memory. Fixed by upgrading to zod 4.6.7. Defence in depth: the payload is limited to 900 bytes before `JSON.parse`, and `parentIds` is capped at 2. Regression test: a 200,000-element invalid array is rejected by the byte bound and by the schema alone, within 5 s.
- `npm audit --omit=dev`: **0 vulnerabilities**.
- Dev/build only: 3 moderate findings (glob, minimatch via workbox-build, which runs at build time only). The fix requires changes upstream in vite-plugin-pwa/workbox. Not shipped in `dist/`.
- Cleared during release: vitest/tinypool critical (Vitest 5.1.2), playwright SSL download high (1.65.2), serialize-javascript high (audit fix → workbox-build 7.4.1).