# Design — Lantern Handoff

## Boundaries
```
src/domain/    pure: schema.ts (Zod), canonical.ts (canonical JSON + SHA-256), revisionGraph.ts (tips, links, cycles, diff)
src/data/      repository.ts (Dexie/IndexedDB adapter, transactional dedup)
src/transfer/  codec.ts (envelope encode/decode, size bound), qr.ts (qrcode render, jsQR decode)
src/app/ src/pages/ src/components/  React UI, no domain logic beyond calling the above
vite-plugin-pwa (generateSW)  precache shell, navigateFallback /index.html
```

## Data
- `Revision { taskId, revisionId, parentIds[0..2], snapshot, createdAt (UTC ISO, display only), author }`
- `Envelope { type:"lantern.handoff", v:1, revision, digest }` → canonical JSON, ≤900 UTF-8 bytes.
- IndexedDB `revisions`: primary `revisionId`, indexes `taskId`, multi-entry `*parentIds`. Stored row adds `digest, receivedAt, origin`.
- No status table: task state is derived from the graph every read.

## Key decisions (ADR-lite)
1. **Derived state over materialized state.** A small number of revisions per task makes derivation cheap; avoids drift between graph and a cached status.
2. **Dedup in one IndexedDB rw transaction** (get → link check → add). Digest is computed before the transaction because WebCrypto promises are not IDB promises. `ConstraintError` from a racing add is re-read and classified.
3. **Link checks use only related rows** (parents, children via `*parentIds`, same task) so cross-task links are detected in both directions without loading the DB.
4. **No compression, one revision per QR.** 900 bytes stays at QR version ≤25 with EC M.
5. **Integer QR scale (8 px/module).** Found in testing: `width: 560` produced non-integer modules that jsQR failed to decode at the 900-byte limit.
6. **Plain CSS with tokens instead of Tailwind.** Saves a dependency and config under time pressure; tokens in `DESIGN.md`.
7. **View-state routing (no URL routes).** Single `index.html` works offline on any static host.

## Error handling
Decode errors are user-facing sentences with a recovery step. Repository returns `created | duplicate | collision | rejected` and never throws for invalid input.

## Testing strategy
Unit + fast-check properties in Node (Dexie on fake-indexeddb). Real QR PNG pixels decoded with jsQR in Node. Playwright drives two isolated Chromium contexts against the production preview with emulated offline.
