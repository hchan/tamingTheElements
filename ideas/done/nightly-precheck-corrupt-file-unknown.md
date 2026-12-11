---
status: done
added: 2026-12-01
source: scout-c4-refill3
---

# Corrupt nightly-precheck.json read as "no precheck"

`readPrecheck` (tools/ci/nightly-precheck.ts) returned undefined for a missing and a torn/invalid file alike, so the fix loop's `precheckNote` treated a corrupt precheck as all-clear. Claim verified against the code on 2026-12-01.

Done: `readPrecheckChecked` returns `{kind:'corrupt', file, why}` for a present-but-unusable file (undefined only when missing); `precheckNote` states it ("unreadable ... UNKNOWN, not clear", file named), which makes the fixer's gate note truthy (needs-human path). `nightly-fix-attempt.ts` uses it. `readPrecheck` is unchanged. Tests in tests/repo/nightly-precheck-pure.test.ts.

OPEN (frozen callers, after the 02:00 push): switch `readPrecheck` to `readPrecheckChecked` in tools/ci/nightly-e2e.ts:384 (and show a corrupt file in status via describePrecheck) and tools/ci/nightly-push.ts:143 and :379, so a corrupt precheck is unknown/red there too.
