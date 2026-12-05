# DESIGN — Lantern Handoff

Quiet confidence during an outage. A light paper workspace under a dark ink header (chosen once; no dark mode).

## Tokens (`src/styles/app.css :root`)
| Token | Value | Use |
|---|---|---|
| `--ink` | #101820 | header, primary buttons, text |
| `--slate` / `--slate-2` | #19252F / #2C3A46 | header pills, hover |
| `--ivory` / `--paper` | #F5F2E9 / #FFFDF8 | page / panels |
| `--amber` | #F2B85B | brand mark, conflict chip, current-tip dot |
| ok / warn / err / info | #1D6B3A / #8A4B00 / #A11D1D / #1F4F7A on tinted backgrounds | notices, always with a text title |
| spacing | 4 / 8 / 12 / 16 / 24 / 32 px | `--s1..--s6` |
| radius | 8px | all surfaces |
| type | system UI stack; mono for eyebrow labels | no web fonts |

## Kiroween night mode
- When the browser reports offline, `html[data-net=offline]` turns the page to night: the header sky fades from sun to moon, stars twinkle, three bats cross once, a jack-o'-lantern lights at the event site skyline, and the brand lantern glows. The page background goes ink-dark while panels stay paper-light for readability. Hero primary buttons switch to amber.
- A text banner states what changed ("The network went dark. The lantern is lit." / "Network is back.") in an `aria-live` region. The animation never carries meaning by itself.
- Online returns to day. The connectivity flag is advisory; "Ready offline" still comes only from the service worker and cache check.
- `prefers-reduced-motion: reduce` stops every animation (verified in E2E).

## Layout
- Top bar: brand (home), "Ready offline" state, advisory network flag, Judge guide.
- Home: one-line promise, then the next action: **Create handover**, **Receive QR**, **Review conflicts (n)** only when n > 0. Below that: task list with search, status filter and derived counts. Device data actions last.
- Max width 960px; panels stack on mobile; two-column rows collapse at 520px.

## Components & states
- **Handover card**: QR (black on white, 4-module quiet zone, integer pixels) + summary, payload bytes, 3 preparation steps, Print / Download / Back. Print stylesheet hides chrome.
- **Receive**: Camera or image. Preview shows title, chips, notes, changed fields vs current view, then explicit Confirm. Outcomes: *Handover stored*, *Already received* (reassuring, nothing stored), *Conflict needs review*, *History incomplete*, *Not imported* with a reason.
- **Conflict**: Version A/B header with author and time; table of fields with "differs" rows highlighted and radio choice per field; "Keep all of A/B"; signer alias; Save creates a merge revision.
- **History**: vertical timeline, amber dot = current tip, merge noted in text.
- Chips always carry words (Blocked, High priority), never colour alone.

## Acceptance checks
- [x] 390px and 1440px screenshots from production preview, no horizontal overflow (Playwright)
- [x] QR decodes from the rendered PNG (Playwright + Vitest pixel test)
- [x] First Tab reaches "Skip to content"; focus ring 3px blue
- [x] Buttons ≥44px tall (36px for secondary small buttons in dense rows)
- [x] Camera-denied → readable fallback message
- [x] `prefers-reduced-motion` honoured: night-mode animations stop (E2E checks computed `animation-name: none`)
- [ ] Formal contrast audit tool not run; colours chosen for ≥4.5:1 text on their backgrounds
