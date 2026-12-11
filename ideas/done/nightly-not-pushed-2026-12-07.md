---
status: done
added: 2026-12-07
sim: no
size: S
---

# nightly:diagnose flags NOT PUSHED when there is nothing to push

On 2026-12-07 `pnpm nightly:diagnose` reported the night NOT PUSHED although `git rev-list --count origin/main..main` was 0 (main and origin/main both at c7e7fa5). The only blockers were "precheck: claude-check failed ... not authenticated in the nightly env" and "nightly not-run: precheck failed".

Idea: a pushed:false status is a missed push only when something is waiting to be pushed. When `origin/main..main` is read and is 0, diagnose exits 0 and prints the blockers as a `NOTE:` line (`nothingToPush` in tools/ci/nightly-diagnose.ts; test in tests/repo/nightly-diagnose.test.ts).

Note (owner matter, not touched here): the claude-check auth failure in the nightly env is a credential issue; the owner re-authenticates it. No credential or ~/.config/tte change is part of this idea.
