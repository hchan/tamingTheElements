---
status: done
added: 2026-11-29
---

# Arena togglePause split

sim: no | size: small | blocked-by: none

Move private togglePause (src/game/scenes/Arena.ts ~381-392) into new src/game/scenes/arena-pause.ts taking driver, ended/online flags, both keyboards and the pause dialog; Arena ~240 calls it. New src/game/scenes/arena-pause.test.ts with fakes: no driver/ended/online does nothing; running pauses for 'user', releases both keyboards, opens dialog; paused resumes and closes dialog; missing second keyboard ok. Keep advance() order untouched.

Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md, package.json. Acceptance: new test fails without the code it pins, typecheck, eslint of changed files, depcruise. Source: planner notes ~/claudetmp/plans/s-slices-6.md.
