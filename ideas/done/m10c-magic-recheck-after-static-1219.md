---
status: done
class: balance
added: 2026-12-19
priority: medium
---

# Re-run the M10c magic on/off check on SIM 170

Static went live in SIM_VERSION 170 (merge 161f3aa3f, [pax-2v2-hot-dot-retune](../done/pax-2v2-hot-dot-retune.md); its Outcome names this follow-up). Pax was the hero that broke the M10c magic bar (256-seed verdict, `git log --grep='M10c'`: no go, pax -5.8 pp).

Re-run the M10c magic on/off check on SIM 170 and record the verdict. Measurement only; no sim change.

## Outcome (2026-12-19, measurement, SIM 170)

Arcade 2v2, scripted vs scripted, 256 seeds from seed 5000, `withMagic` 0 vs 1 (`TTE_SIM_FLAGS`). Per-hero win-rate change, magic on minus off, in pp:
cyclonius -6.8, pax -6.4, curomo +4.5, rokcore +4.3, fiara -3.6, lavax +3.3, echo +3.0, morblass +2.8, treenoc +1.7, ishimi -1.6, sindarosa -1.5, wispera +0.2. Max |d| 6.8.

Verdict against the 5.0 pp bar: NO GO for magic go-live. Two heroes break it, cyclonius (-6.8) and pax (-6.4). Pax improved only from the old -5.8 to -6.4 in the wrong direction, so Static did not fix the pax magic gap. Follow-up (not started): a magic-side retune or a per-hero magic tweak for cyclonius and pax, then repeat this run. No sim change in this commit.
