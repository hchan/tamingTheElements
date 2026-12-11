---
status: done
priority: low
added: 2026-12-08
---
# online-measure strict flags

Goal: tools/online-measure.ts rejects percent flags over 100, non-integer ticks/seed/delay/rollback, batch-every below 1 and empty values (exit 2, `bad --<k>`).
