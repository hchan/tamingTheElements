---
status: done
priority: high
added: 2026-12-09
---

# Fix red: arcade-tag picker Tab order

Goal: nightly red tests/e2e/arcade-tag.spec.ts:56 (Tab order deep equality); find cause, fix, verify.

Cause: 7d71f96df (one Tab stop per radio group) removed two stops; spec updated. Verified on PC job raw-20261209-080130-short-ae833c (pass).
