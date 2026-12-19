---
status: done
added: 2026-12-19
sim: no
size: S
priority: low
---

# Test tools/dev/mutant.ts (listed untested by pool:check --next)

`tools/dev/mutant.ts` is a script with no exports; `tests/repo/mutant-script.test.ts` covers KILLED/SURVIVED but `pool:check --next` still listed it (no test file name or import matches). Add `tests/repo/dev-mutant.test.ts`: usage errors, flag rejection, sed failure, runner argv plumbing, runner exit mapping and restore, all on a fixture git repo under `.scratch/`. The test found a real bug: a runner that fails to spawn was reported as KILLED (exit 0); now exit 2 with a message, file restored.

## Files

- `tests/repo/dev-mutant.test.ts`
- `tools/dev/mutant.ts` (spawn-error fix, 5 lines)
- `tools/ci/pool-untested.ts` + `tests/repo/pool-untested.test.ts` (an untested-tool scan now counts a test that spawns the script by its `tools/<dir>/<name>.ts` path; no-export CLI scripts cannot be imported)
