---
status: done
added: 2026-12-27
priority: high
size: S
sim: no
class: bug
---
# A new browser red can no longer be pushed as "unrelated"

On 2026-12-27 at 12:22 the watcher's second chance pushed `ada9a57` although its full browser run had two new, unrecorded reds.

Cause: `redsAreUnrelated` compared the changed files with the spec file and its imports only. A spec drives the built game without importing it, so a change under src counted as unrelated to every red.

Fix: a change to anything the browser loads (src except unit tests, public, the page itself) makes every red related, so the last green run is the target, or nothing is pushed.

## Files

- `tools/ci/nightly-red-unrelated.ts`
- `tests/repo/nightly-push-history.test.ts`
- `tests/repo/nightly-push-second-chance.test.ts`
- `tests/repo/ci-pure-mutation-probes-3.test.ts`
- `docs/TESTING.md`

## Outcome

Done 2026-12-27. Tests that fail without the fix: `tests/repo/nightly-push-history.test.ts` and `tests/repo/nightly-push-second-chance.test.ts`.
