---
status: done
added: 2026-12-10
Sim: no
priority: low
wp: git-env-isolation-flake-not-reproduced
---

# git-env-isolation flake: not reproduced

A previous agent saw `tests/repo/git-env-isolation.test.ts` fail once in a full `tests/repo` run under load and pass 4/4 alone. Reproduction attempt on 2026-12-10 (Mac, load1 up to 17):

- 10 runs alone: 10/10 passed (4 tests each, about 4 s).
- 5 runs while two parallel `vitest run tests/repo/ideas-*.test.ts` were running: 5/5 passed (3.9 to 4.4 s each).

Reading found no concrete cause: the fixture uses `mkdtempSync` in a unique `.scratch/decoy-*` dir, the git env is stripped by `tests/setup/git-env.ts`, and the nested vitest run already has a 240 s timeout. The only default 5 s timeouts are the three cheap git-spawning tests (about 100 ms each). No code changed. If it recurs, capture the failure message from the full run (suspect: the nested `corepack pnpm exec vitest` child starved for CPU) before changing anything.
