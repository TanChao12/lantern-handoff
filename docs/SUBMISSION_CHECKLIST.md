# Submission checklist (deadline 2026-12-04 22:00 UTC = 2026-12-05 06:00 MYT)

Stop feature work by **21:15 UTC**.

## You must do (needs your accounts)
1. [ ] Create a **public** GitHub repo (e.g. `lantern-handoff`), then `git remote add origin <url>` and `git push -u origin main`. Confirm the MIT license shows in About and `.kiro/` is visible.
2. [ ] Deploy to HTTPS. Easiest: Netlify Drop (https://app.netlify.com/drop), drag `dist/` after `npm run build`. Or Vercel/Cloudflare Pages from the repo: build `npm run build`, output `dist`.
3. [ ] On the deployed URL: wait for **Ready offline**, go offline, reload, then create and import a QR between two profiles or devices.
4. [ ] Optional but valuable: two phones in airplane mode, camera scan. Record the result in `docs/TEST_REPORT.md`.
5. [ ] Record the video with `docs/DEMO_SCRIPT.md` (<3 min) and upload to YouTube as **Public**.
6. [ ] Fill Devpost from `docs/DEVPOST.md` with the real URLs. Category: Frankenstein. Student bonus details go only in the form.
7. [ ] Submit before 22:00 UTC. Check that the submission shows as submitted, not draft.

## Already done (verified locally)
- [x] `npm test` 20/20, `npm run test:e2e` 4/4, typecheck, build
- [x] `.kiro/` specs, steering, hook, skills present and not ignored
- [x] LICENSE (MIT, author from git config "wei chao": change it if you want a different name)
- [x] No secrets or personal data in the repo; demo data is fictional
