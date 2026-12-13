---
status: done
added: 2026-12-13
priority: low
---

# golden:record all-or-nothing

Item 5 of scout-followups-2026-12-13. `tools/gen/record-golden.ts` wrote each golden atomically but not the set, so a failure partway left a mix of
old and new goldens. Now every golden is staged as `<path>.new`, each original is copied to `.bak` and the staged file renamed over the target (the target never goes missing); any failure renames
the backups back and removes all staged and backup files. Test: a fake fs that throws on the second golden's rename (tests/repo/golden-tools-argv-atomic.test.ts).
Residual: if a rollback rename fails, every other target is still restored, one error line names each failed `.bak` (the set may be mixed), only those `.bak` files stay for a manual restore and the original error is rethrown.
