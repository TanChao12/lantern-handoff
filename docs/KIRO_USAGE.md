# How Kiro was used

Everything below happened in one Kiro IDE agent session (model: Claude Opus via Kiro) on 2026-12-04 (UTC). The workspace was empty at the start (no Git repo, no files). No pre-existing code was used. Libraries are standard npm packages listed in `package.json`.

## Timeline (UTC)
| Time | What happened |
|---|---|
| 19:09 | Inspected the empty workspace, clock and toolchain. Deadline 22:00 UTC confirmed against the rules page. Chose survival-first ordering: core gate before docs. |
| 19:10 | Initialized Git and npm. Installed React, Dexie, Zod, qrcode, jsQR, vite-plugin-pwa, Vitest, fast-check, Playwright. **Decision:** skip Tailwind and use plain CSS tokens (one fewer build dependency). |
| 19:11 | Wrote pure domain: `schema.ts`, `canonical.ts`, `revisionGraph.ts`. Then codec and Dexie repository with transactional dedup. |
| 19:12 | Wrote unit + property tests from spec invariants. First run: **19/20**. |
| 19:13 | **Bug:** the 900-byte QR at `width: 560` would not decode with jsQR. Two probes isolated non-integer module scaling; integer `scale: 8` decodes. Fixed, **20/20**. |
| 19:14–19:19 | Built UI: dashboard, form, share card, receive + preview, history, conflict resolver, judge guide. Typecheck + build passed on the first try. |
| 19:20–19:22 | Playwright E2E with two isolated contexts against production preview, offline reload, PNG import, duplicate, conflict, resolution, persistence. 3/4 at first (skip-link focus test ran after other interactions); fixed the test order, then **4/4**. |
| 19:23 | Reviewed real screenshots (390px, 1440px). No layout fix needed. |
| 19:23–19:30 | Checked Taste Skill upstream (reviewed, not installed; see `SKILLS.md`). Created agent hook, specs, steering, six skills and docs. Ran `npm audit` and recorded the decision not to force-upgrade. Clean `npm ci` followed by typecheck, build, unit tests (20/20) and E2E (4/4) all passed. First commit. |

| 23:36–23:53 | Release audit: investigated GHSA-mrhx-c7xc-m3w5 (zod), upgraded to zod 4.6.7 with no code changes, and added a regression test. Upgraded Playwright to 1.65 and Vitest to 5 and ran `npm audit fix`; production dependencies now show 0 vulnerabilities. Added `netlify.toml` with a strict CSP and mirrored it in `vite preview`. 21 unit + 4 E2E pass. |
| 23:54 | Noticed the deadline (22:00 UTC) had passed during release work and reported it to the user. |
| 00:00–00:10 | Netlify setup following https://netlify.ai: CLI login ticket approved by the user, `netlify init` (skills went to `.agents/`, which is gitignored as third-party), Netlify MCP server added to `.kiro/settings/mcp.json`, linked to the existing Git-connected project. |
| 00:13–00:35 | At the user's request, added a Kiroween night mode on offline (CSS-only, decorative, reduced-motion safe, aria-live banner). One visual fix after reviewing the screenshot: shrank the sky to the header height and made the night hero button amber. E2E 5/5. |
| 00:35–00:45 | Ran the E2E suite against the live site and found Netlify's injected badge script logging CSP and offline errors. Scoped the console filter to that source only. Live 5/5. |

## Spec-driven development
`.kiro/specs/lantern-handoff/` holds `requirements.md` (EARS, IDs R1–R10), `design.md` (boundaries plus ADR-lite decisions) and `tasks.md` (checked off). The requirements were set by my brief. Kiro turned them into invariants, and those invariants were written as property tests: canonical key-order invariance, roundtrip, idempotent import, tip convergence under permutations, and rejection leaving the store unchanged. Honest note: under deadline pressure the spec files were written alongside the code rather than strictly before it.

## Property-based testing
fast-check runs in `tests/codec.test.ts` and `tests/repository.test.ts`. The convergence property (25 random import orders of a branching DAG) is the main guard that the graph logic does not depend on arrival order. The bug PBT did *not* catch was the QR scaling bug; the boundary pixel test caught that one.

## Agent hooks
`.kiro/hooks/domain-tests-on-save.json` (PostFileSave on `src/(domain|data|transfer)/*.ts`) runs the Vitest suite. Kiro reported it becomes active on the **next session start**. **Firing has not been verified yet.**

## Steering
`.kiro/steering/product.md`, `tech.md`, `structure.md`. These hold the product honesty rules (no encryption claims), the stack and commands, and the layering rule.

## Skills
Six small project skills in `.kiro/skills/`. See `docs/SKILLS.md` for status. Not used: MCP servers, custom agents, Kiro Powers, Kiro Crew.
