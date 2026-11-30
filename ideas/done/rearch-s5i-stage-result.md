---
status: done
added: 2026-11-30
---

# Typed Result per nightly stage (rearch slice 5i)

Pure mappers in `tools/ci/nightly-stage.ts` turn a precheck outcome (`pass|fail|error`), `NightlyStatus` and `PushStatus` into the existing `Result` of `tools/ci/result.ts`. `nightly-fix.ts` appends one line per stage to `tte-gate/nightly-stages.jsonl` (shadow mode, best effort). No CLI exit code changes; `nightly-push.ts` untouched.
