---
status: done
added: 2026-12-23
priority: medium
class: e2e-trim
---

# Fast arena teardown for e2e (8-11 s per arena swap on the PC)

Measured in e2e-arcade-super-trim-1223: leaving an arena page (navigation to about:blank or the next arena) costs 8-11 s of Phaser/WebGL teardown under SwiftShader, which is about 60% of arcade-super's 28 s and likely of every multi-boot spec. Idea: a test-only hook (`__TTE__.arena.release()` or a WebGL context `loseContext()` plus texture destroy before navigation) that frees the GPU resources cheaply, then measure a spec with 3 boots. If it holds, apply spec-wide in tests/e2e/support (owner of that folder).

## Outcome

Hypothesis REFUTED; hook reverted (src and spec unchanged vs the e2e-arcade-super-trim-1223 branch). Measured on the PC, tests/e2e/arcade-super.spec.ts (long gate):

- Playwright's own `page.close()` is already instant: 2-75 ms, `context.close()` 211-499 ms, `runBeforeUnload:false` no different (20 ms) (job 20261223-101738-short-4a8fcf, 34 s). The 8-11 s seen earlier was navigating an arena page to about:blank, which the spec no longer does.
- Prototype `__TTE__.release()` (game.destroy(true) + wait for the destroy event) costs 20-470 ms at each exit, but the spec did not get faster: baseline 37.0 s (tests 11.1/12.2/10.6, job 20261223-103655-short-54b270) vs with the hook at every exit 41 s (11.4/14.8/12.1, job 20261223-104000-short-6a95e8). Under 2 s exit: yes; 30% under: no.
- `WEBGL_lose_context.loseContext()` is the expensive call: it blocked 8.2 s and 10.1 s (jobs 20261223-103455-short-0c4712, 20261223-101738-short-4a8fcf); the cost just moves, the next arena still takes 2.6-12 s.
- First hook version put `game.loop.sleep()` before `destroy` and the destroy event never fired (evaluate hung 60 s, job 20261223-102746-short-1eadcd): Phaser destroys on its next frame.

So the time is the per-test work on a SwiftShader page (boot, 3 casts, real-time shake wait), not unload. No rollout idea filed. Evidence: .scratch/arena-fast-teardown-hook-1223/run*.log. Test path: none added (no src change shipped).
