---
status: done
added: 2026-12-15
priority: medium
---
# hud-labels-sf-charge-8

The `hud-labels-sf` spec (merged unproven in `hud-labels-sf-assert`) expected Charge to read H under the SF preset; the PC run read 8. `actionKeyLabel` keeps the number while the primary key equals the default (Charge's primary is H in both layouts), and `bindings.test.ts` pins that. Spec now expects 8 for Charge and `;` for Cleanse. PC e2e: 1 passed (job raw-20261215-211955-full-61b02f, sha e9b8df6).
Lesson: an e2e assertion merged without a browser run was wrong; run the spec on the PC before merging.
