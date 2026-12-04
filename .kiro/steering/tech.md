# Tech

- React 18, TypeScript strict, Vite 6, vite-plugin-pwa (generateSW), Dexie 4, Zod 3, qrcode, jsQR.
- Tests: Vitest + fast-check (Node, fake-indexeddb), Playwright Chromium against `vite preview`.
- No runtime network: no CDN, fonts, telemetry, APIs, AI. All assets bundled.
- Commands: `npm ci`, `npm test`, `npm run typecheck`, `npm run build`, `npm run preview`, `npm run test:e2e`.
- QR: error correction M, margin 4, integer scale 8. Envelope ≤ 900 UTF-8 bytes.
- Prefer existing deps; add one only with a recorded reason.
