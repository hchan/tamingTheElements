---
status: done
added: 2026-12-01
sim: no
size: S
---

# gate-miss: a failed `git log` must not read as zero missed gate slots

`readMainLog` (tools/ci/gate-miss.ts) returned `[]` when git failed, so slo:check, pc:greens and the pc-gate alarm saw no main commits and counted zero missed slots (a silent all-clear).

## Plan
- `readMainLogChecked` returns `{ ok: true, log } | { ok: false, error }` so a caller can treat the log as unknown.
- `readMainLog` keeps its type, and writes `RED gate-miss: git log failed: <err>` to stderr on failure.
- Test in tests/repo/gate-miss-agree.test.ts. Do not edit tools/ci/slo*.
