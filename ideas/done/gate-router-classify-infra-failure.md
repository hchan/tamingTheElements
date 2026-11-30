---
status: done
added: 2026-11-30
---
# Gate router: classify infra failures (not a test red)

A builder's PC `gate:fast` died with `tar: Write error` (exit 128), an infra failure, and was reported as a red or "no cause".

Goal: when `gate:fast --pc` relays a failed remote job, scan the output tail for infra signatures (`tar: Write error`, ssh exit 255, `No space left on device`) and print `gate infra failure: <signature> (not a test red)`. No new exit code (none of the reserved codes in docs/TESTING.md fits); the verdict stays 1.

Files: `tools/ci/infra-failure.ts` (pure classifier), `tools/ci/gate-pc.ts` (call site), `tests/repo/infra-failure.test.ts`, `docs/TESTING.md` (one line).
