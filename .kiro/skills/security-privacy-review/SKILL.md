---
name: security-privacy-review
description: Use when handling untrusted QR input, rendering imported text, or preparing a release.
---

# security-privacy-review

- Bound payload size before `JSON.parse`.
- Validate with strict Zod (`.strict()`, enums, UUID, lengths, parent count, no self-parent); then verify digest.
- Run cycle and cross-task link checks before persisting; rejected input leaves the store unchanged.
- Render imported text as React text; never `dangerouslySetInnerHTML`.
- No secrets in code or logs; no external data transfer; no encryption or authenticity claims.
- Review `npm audit` output; do not run `npm audit fix --force` (breaking upgrades).
- Never log real personal or operational data; demo data is fictional.
