# Demo script (target 2:50)

Record the real app. Use two browser windows with **different profiles** (or a laptop and a phone). No music unless you own it.

| Time | Show | Say |
|---|---|---|
| 0:00–0:20 | Home screen | "Shift crews hand over unfinished work, often where the network is down. Lantern Handoff carries the handover in a QR code." |
| 0:20–0:45 | Open https://lantern-handoff.netlify.app in both; both show **Ready offline**; turn network off (DevTools offline or airplane mode). The header turns to night with a moon and bats, and the banner says "The network went dark. The lantern is lit." Reload both | "Both devices loaded it once. Now the network is dark, and it still opens." |
| 0:45–1:20 | A: Create handover → Save → QR card. B: Receive QR → camera or choose screenshot → preview → Confirm | "The QR is the data: about 600 bytes with a SHA-256 checksum. B checks it, previews it and stores it." |
| 1:20–1:40 | B: scan the same QR again → **Already received**; reload B | "Scanning twice stores it once. It survives a reload." |
| 1:40–2:10 | Edit differently on A and B, swap QRs → **Conflict · 2 versions** → Review conflict → choose fields → Save → send merge back to A | "Neither edit is lost. A person picks fields, and the merge links both versions." |
| 2:10–2:35 | Kiro: `.kiro/specs/.../requirements.md`, `tests/repository.test.ts` convergence property, `npm test` + `npm run test:e2e` output | "Kiro spec, then invariants, then property tests. A boundary test caught a real QR scaling bug." |
| 2:35–2:50 | README limitations | "No encryption, and the first load needs internet. Paper can still carry a digital record between disconnected devices." |

Do not show a pre-recorded simulation. If physical airplane mode isn't shown, say "browser offline mode".
