---
status: done
added: 2026-11-30
---

# check:pc classifies infrastructure failures

`tools/ci/gate-pc.ts` prints `gate infra failure: <signature> (not a test red)` via `tools/ci/infra-failure.ts`; `tools/ci/check-pc.ts` relayed the same PC results without it, so a disk-full or `tar: Write error` job looked like a test red. Reuse the helper on a failed job (verdict stays exit 1) and on a failed submit (the Mac-side `tar: Write error` during prepare surfaces as the thrown message; verdict stays 94). Tests cover both and fail without the hook.
