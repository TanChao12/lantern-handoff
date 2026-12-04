---
name: offline-first-engineering
description: Use when touching the service worker, PWA config, IndexedDB, or QR transfer paths.
---

# offline-first-engineering

- Verify against `npm run build && npm run preview`, never the dev server.
- Proof of offline = page reload with network disabled after priming; `navigator.onLine` alone is not proof.
- Use two isolated stores (separate browser contexts/profiles) for transfer tests.
- No remote runtime assets (fonts, CDNs, APIs). Check the network panel / precache manifest.
- Digest must be over canonical bytes; dedup must be one IndexedDB transaction.
- Unknown parents stay visible as incomplete history; never fake completeness.
