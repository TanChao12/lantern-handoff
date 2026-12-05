# Tech

- React 18, TypeScript strict, Vite 6, vite-plugin-pwa (generateSW), Dexie 4, Zod 4.6.7+ (>=4.6.6 required, GHSA-mrhx-c7xc-m3w5), qrcode, jsQR.
- Tests: Vitest 5 + fast-check (Node, fake-indexeddb), Playwright 1.65 Chromium against `vite preview` (preview mirrors the production CSP). `BASE_URL=<url> npm run test:e2e` runs the same suite against a deployed site.
- No runtime network: no CDN, fonts, telemetry, APIs, AI. All assets bundled.
- Commands: `npm ci`, `npm test`, `npm run typecheck`, `npm run build`, `npm run preview`, `npm run test:e2e`.
- QR: error correction M, margin 4, integer scale 8. Envelope ≤ 900 UTF-8 bytes.
- Prefer existing deps; add one only with a recorded reason.
- Hosting: Netlify, `netlify.toml` (build `npm run build`, publish `dist`, strict CSP, no-cache for sw.js/index.html). Git-connected: a push to main deploys production.
- Day/night theme is driven by `html[data-net]` and CSS only; it is decorative, and text banners carry the meaning. `prefers-reduced-motion` disables all animation.
