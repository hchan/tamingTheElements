---
status: done
added: 2026-12-08
sim: no
size: S
---

# lint-suppression-audit

Audit of eslint-disable / @ts-expect-error in src (non-core) and tools (non-frozen). Removed each suppression and re-ran eslint: every one still fails without it (none dead), so all kept; missing reasons added. fx-sink.test.ts @ts-expect-error is a deliberate compile-failure check, kept. tools/ci/nightly-fix-logic-claude.ts skipped (frozen).
