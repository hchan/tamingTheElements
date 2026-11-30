---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# pool:check --next honours the `sim: no` front matter

`classifyIdea()` in `tools/ci/pool-check-next.ts` tagged an idea `[sim]` whenever its text matched `src/core|golden|SIM_VERSION`, even when the text said "no src/core" and the front matter said `sim: no`. Fix (done with this idea): read the `sim: yes|no` front matter first (also as the first field of the `sim: no | size: S | ...` line) and honour it before `TOUCHES_SIM`. Files: `tools/ci/pool-check-next.ts`, `tests/repo/pool-check.test.ts`.

Open follow-up: the bare word `art` still tags `[art]`; narrow it (for example only `art:` front matter or `sprites`).

Done: commit a2c1d7a57 (sim front matter honoured in tools/ci/pool-check-next.ts); the open art-word follow-up is pool-next-art-tag-narrow.
