---
status: done
added: 2026-12-01
---

# Pin the rest-tier push gap with it.fails

Detection half of item 2 of [nightly-tier-ledger-and-push-check](../brainstorm/nightly-tier-ledger-and-push-check.md): `tests/repo/nightly-push-rest-tier.test.ts` holds two `it.fails` cases (a rest-tier pass is pushable through `pushRoute` and `secondChancePick` today) plus a passing important-tier case. Touches no nightly-push* file. The fix (after the 02:00 push) makes `nightVerdict`/`pushRoute` tier-aware and turns the `it.fails` into `it`.

Resolved by 76fbcfbf3.
Done 2026-12-01: 76fbcfbf3 tests/repo/nightly-push-rest-tier.test.ts pins the rest-tier push gap with two it.fails; the tier-aware fix belongs to nightly-tier-ledger-and-push-check
