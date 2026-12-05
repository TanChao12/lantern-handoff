# Devpost draft

**Name:** Lantern Handoff
**Tagline:** When the network goes dark, the handover lives on.
**Category:** Frankenstein · Bonus: Best Student Project – Frankenstein (only if eligible; enter student details privately in the Devpost form, not in the repo)

**Links:** App: https://lantern-handoff.netlify.app · Repo: https://github.com/TanChao12/lantern-handoff · Video: `[YOUTUBE_URL]` (to be added by you)

## Inspiration
Event and facilities crews hand over unfinished work at shift change: a tripped generator, a blocked fire door, a missing cable. These sites are often where Wi-Fi and mobile data fail first. A note that is lost or arrives twice leads to repeated work or a step that nobody does.

## What it does
Device A writes a structured task update and shows a QR code. The QR holds the task data itself, not a link to it. Device B scans the code with no internet. When the network drops, the app switches to a Kiroween night scene with a moon, bats and a lit lantern, and tells the crew everything still works. Device B, previews the update, and stores it. Scanning the same card again is a no-op. If two crews edit the same task while disconnected, both versions are kept, the conflict is shown side by side, and a person chooses field by field. The result is a merge revision that can be handed back on another QR.

## How we built it
- React + TypeScript + Vite PWA. A service worker precaches the whole app, and "Ready offline" only shows once the worker controls the page and the shell is cached.
- Each update is an immutable revision in a per-task graph (DAG). Current state is derived from the graph tips; timestamps never pick a winner.
- QR envelope: canonical JSON with recursively sorted keys and a SHA-256 digest, capped at 900 bytes, error correction M.
- Import path: size check, then strict Zod schema, then digest verification, then cycle and cross-task link checks, then one IndexedDB transaction for dedup.
- Built with Kiro: spec (EARS requirements, design, tasks), steering docs, six project skills, an agent hook, and property-based tests derived from the spec invariants.

## Challenges
- A QR at the 900-byte limit rendered at 560px would not decode with jsQR. A boundary test caught it, and the cause was non-integer pixels per module. Rendering at an integer scale fixed it.
- Detecting cross-task links in *both* directions, plus cycles that a late import completes, without loading the whole database. A multi-entry `parentIds` index solved this.

## Accomplishments
- A real optical handover: Playwright decodes the app's own rendered PNG in a second, isolated browser while offline. A duplicate scan leaves exactly one record. Conflict resolution converges both devices.
- 21 unit/property tests and 5 end-to-end tests pass locally **and against the live Netlify site**.
- Fixed a high-severity Zod advisory (GHSA-mrhx-c7xc-m3w5) before release. Production dependencies show 0 known vulnerabilities, and the site runs under a strict CSP.

## What we learned
- A spec with explicit invariants makes property tests easy to write.
- "Online" flags are not evidence. Offline readiness must be checked against the service worker and the cache.

## What's next
Multi-revision bundles for long histories, optional signing for authenticity, and a field test with a real crew.

## Kiro usage
See `docs/KIRO_USAGE.md`. Used: spec-driven development, steering, project skills, an agent hook (created; firing unverified), PBT, and the Netlify MCP server config (added at release; not used for the build). Not used: custom agents, Powers.

## Eligibility checklist
- [ ] Public GitHub repo with MIT license visible in About
- [ ] `.kiro/` committed at repo root
- [x] Working HTTPS URL, free, no login: https://lantern-handoff.netlify.app
- [ ] Public YouTube video < 3 min of the real app
- [ ] Category Frankenstein selected; student bonus details entered privately if eligible
- [ ] Submitted before 2026-12-04 14:00 PT (22:00 UTC)
