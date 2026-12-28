---
status: done
added: 2026-12-27
priority: high
size: S
sim: no
class: bug
---
# A commit whose browser run failed can no longer be pushed because it passed the PC gate

On 2026-12-27 at 19:28 the watcher's second chance pushed `9561c99` although its own full browser run had one new, unrecorded red.

Cause: the last green full run was already live, so the pick swapped in the newest sha the PC gate had passed. That was `9561c99`
itself. A gate:commit pass has no browser evidence, and nothing compared the sha with the red runs. (The red was a test fault, so the
pushed game was fine.)

Fix: a PC green that is, or contains, a commit with new browser reds since the last clean full run is never a push target
(`containsNewRed`). A proven fix still goes out through the re-verify path or a clean full run.

## Files

- `tools/ci/nightly-push-history.ts`
- `tools/ci/nightly-gate-green-pick.ts`
- `tools/ci/nightly-push.ts`
- `tests/repo/nightly-push-pcgreen.test.ts`
- `tests/repo/nightly-gate-green-pick.test.ts`
- `tests/repo/claudetmp-scripts.test.ts` (its two slow tests were killed at 60 s on a busy Mac, which undid this merge once)
- `.claude/hooks/pre-push-local-ci.sh` (rare hang that failed this branch's PC check)
- `tests/repo/hook-hardening.test.ts`

## Outcome

Done 2026-12-27. Tests that fail without the fix: `tests/repo/nightly-push-pcgreen.test.ts` (two cases); the second caller is covered by
`tests/repo/nightly-gate-green-pick.test.ts`.

Also fixed here, because it failed this branch's PC check: the pre-push hook could hang for its whole budget (14 minutes by default) when the
one signal that stops its watchdog arrived too early and was lost. Seen before and never explained. It now repeats the signal. Test:
`tests/repo/hook-hardening.test.ts` ("the first TERM to it is lost").
