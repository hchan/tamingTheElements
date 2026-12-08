---
status: done
added: 2026-11-30
---

# Moving an idea to ideas/done rewrites inbound links

Size: S. Moving an idea file with `git mv` from `ideas/brainstorm` to `ideas/done` leaves bare-filename links in other idea files dangling; `tests/repo/ideas-links.test.ts` then fails on main (seen with `followups-1130g.md`, 6 links).

Add a tools script (for example `tools/ci/idea-move.ts`: `pnpm idea:move <slug> <folder>`) that does the `git mv`, updates `status:` and rewrites relative links to the file in every other `ideas/**/*.md`. Alternative: make the dangling-link failure message in `ideas-links.test.ts` print the suggested `../done/<file>.md` repoint. Add a test that fails without it.
