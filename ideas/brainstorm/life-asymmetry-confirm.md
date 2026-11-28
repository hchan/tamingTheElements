---
status: idea
added: 2026-11-27
source: qa-r48-findings.md (#14)
---

# Confirm intended life asymmetry between heroes

QA r48 saw hero life totals differ by a lot: 2v2 Echo 438 vs Morblass 359; phone 1v1 Wispera 795 vs Fiara 547. The picker now shows life scaled (r48 triage), so players can see it, but nobody has confirmed the gap is intended.

Next step: a balance check (`pnpm balance:compare`, data in `src/core/data`) and an owner or designer decision: keep the asymmetry (and say so in the picker), or set the life pools to equal values. Any data change needs a stated reason and a golden or baseline re-record.
