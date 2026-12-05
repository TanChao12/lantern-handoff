# Test report

Environment: Windows, Node v24.22.0, npm 11.19.1. Initial run 2026-12-04 19:22 UTC (Playwright 1.49); release rerun 2026-12-04 23:50 UTC after security upgrades (zod 4.6.7, Vitest 5.1.2, Playwright 1.65.2).

## Commands and results
| Command | Result |
|---|---|
| `npm test` (`vitest run`) | **21 passed / 21** (2 files; 20 before the Zod advisory regression test was added) |
| `npm run typecheck` (`tsc --noEmit`) | exit 0 |
| `npm run build` | built; PWA precache 8 entries (~531 KiB) |
| `npm run test:e2e` (Playwright vs `vite preview`) | **4 passed / 4**, also with the production CSP applied in preview |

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

## Scope notes and limits
- Unit tests use Dexie on **fake-indexeddb** in Node. Real browser IndexedDB is exercised only by the E2E test.
- Offline = Chromium **emulated** offline (`context.setOffline`), not physical airplane mode.
- **Not yet verified:** physical two-device airplane-mode test; live camera scanning of a real code (only the denied path is automated); print output on paper; Safari/Firefox; deployed HTTPS URL.
- Visual check: I reviewed the 390px dashboard and 1440px share screenshots myself. No automated contrast audit was run.

## Dependency audit (release, 2026-12-04 23:50 UTC)
- **GHSA-mrhx-c7xc-m3w5 (zod <4.6.6, high, CWE-770):** collecting validation issues for every failing element of a large array can exhaust memory. Fixed by upgrading to zod 4.6.7. Defence in depth: the payload is limited to 900 bytes before `JSON.parse`, and `parentIds` is capped at 2. Regression test: a 200,000-element invalid array is rejected by the byte bound and by the schema alone, within 5 s.
- `npm audit --omit=dev`: **0 vulnerabilities**.
- Dev/build only: 3 moderate findings (glob, minimatch via workbox-build, which runs at build time only). The fix requires changes upstream in vite-plugin-pwa/workbox. Not shipped in `dist/`.
- Cleared during release: vitest/tinypool critical (Vitest 5.1.2), playwright SSL download high (1.65.2), serialize-javascript high (audit fix → workbox-build 7.4.1).