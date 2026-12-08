---
status: done
added: 2026-11-29
sim: no
size: S
---

# pool:check --next prints each candidate's blocker

`pnpm pool:check --next` prints a bare list of slugs (`pool-check-next-classify` tags the class of launchable ones). When a slug is left out, or when it prints `none`, the coordinator cannot tell why. Print one line per examined candidate with its blocker: `owner` (owner-only), `itch`, `sim` (sim hold), `backend`, `running` (an agent or claim already holds it), `done` (already merged). Launchable candidates keep their class tag. A `--why` or default footer is enough; keep the launchable list first.

Files: tools/ci/pool-check.ts, tools/ci/pool-check-next.ts, tests/repo/pool-check.test.ts. Related: `pool-check-next-classify`, `pool-next-skip-held`.
