---
status: done
added: 2026-12-22
priority: medium
class: bug
---
# Recheck two vulkan-backend e2e reds on the default backend

An interrupted full e2e run on the PC with the vulkan GL backend (job raw-20261223-050237-full-1df2ab) showed two reds after retry: tests/e2e/move-backward.spec.ts:79 and tests/e2e/ambient-overlays-stages.spec.ts:21. Neither is in tools/ci/known-red.json. Decide whether they are red on main with the default backend.

## Plan
1. Run both specs twice through the e2e router (PC).
2. Both green: vulkan-only; record here, do not touch known-red.json.
3. A spec red: find the cause, fix if small, else record evidence here.

## Outcome
Rechecked on the default backend, PC, two runs, both exit 0:

- tests/e2e/move-backward.spec.ts:79: passed first try in both runs. Not red on default; the vulkan red does not reproduce.
- tests/e2e/ambient-overlays-stages.spec.ts:21: FLAKY on the default backend in both runs (job raw-20261223-055638-short-61af17 and job 20261223-060121-short-f46b96). The fire and water cases failed the first attempt and passed on retry. Failure: line 35, `expect(terrain()).toMatchObject({ stage, backdrop })` received `{ backdrop: 'earth', stage: 3 }` instead of fire/1 (fire case) and water/2 (water case), i.e. the 4-iteration weather-cast loop (lines 29-34) ends on the earth stage. So the vulkan red is not vulkan-only: the spec already flakes on the default backend (2 of 2 runs, retry hides it).
- Cause: `terrain()` reads the terrain view's last painted frame, and `step()` does not draw one, so the spec read a stale frame (the start earth/3 stage) right after the weather cast. Fix in tests/e2e/ambient-overlays-stages.spec.ts: wait 3 animation frames (`framesN`) before each read and assert with `expect.poll`. Proof: 3 router runs with `--retries 0`, 4 passed, 0 flaky each (jobs 20261223-060335-short-8252ea, 20261223-060725-short-573bcc, 20261223-060713-short-211667). known-red.json untouched.

Note: the router printed an identical stale `e2e ran on:` line (job 055638) for run 2; run 2 is job 20261223-060121-short-f46b96, sha 378f7a2 (see its `PC e2e` summary line).
