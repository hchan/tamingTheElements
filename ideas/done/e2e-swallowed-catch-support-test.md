---
status: done
added: 2026-12-15
priority: medium
---

# e2e swallowed catch in support/test.ts

`attachFailureCapture` swallowed errors with `.catch(() => undefined)`. It now reports them on stderr (still best effort, never masks the
test's own failure), so the ratchet fixture `tests/repo/fixtures/e2e-swallowed-catch.json` drops its `support/test.ts` entry (now `{}`).
