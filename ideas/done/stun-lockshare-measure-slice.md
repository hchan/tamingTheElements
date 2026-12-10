---
status: done
priority: low
added: 2026-12-10
---

# Stun lockShare measure (1v1, released roster), measurement only

Twin of ideas/brainstorm/stun-retune-snag-streak-levers.md. No sim change, no flags, no SIM_VERSION bump.

lockShare is not a `sim:match --tournament` output; it comes from `tools/sim/stun-lock.ts` (share of fight ticks a character spends hit-stunned,
Arcade round robin, scripted agents, level 3, Normal). Target: ideas/done/stun-overpowered-retune-sim.md only says it "should fall but not to zero"
(v119 reference .1759 1v1, .1063 2v2, supersPerMatch 6.80 / 19.39); no numeric target exists.

Measurement (main at merge of SIM_VERSION 153 era, `corepack pnpm exec tsx tools/sim/stun-lock.ts --roster released --seeds 2`, 1v1):

```
{"matches":1104,"lockShare":0.1781,"longestRun":179,"longestRunGame":65,"runs":60979,"stunned":1819249,"total":10216736,"runP90":55,"meanRun":29.37,"hitsPerCombo":1.38,"supersPerMatch":7.563}
```

Per hero (same run, scratch script splitting the same counters by race, overall again 0.1781; top 5): vortigal .2530, durrok .2406, ouroth .2394,
brazgor .2357, wispera .2349. Next: kindrel .2334, nykra .2334, echo .2317, curomo .2315, abyssor .2295, treenoc .2292, pax .2198; lowest sindarosa .0757,
morblass .0828, zephra .0911. Snag heroes (curomo, echo, treenoc, wispera) all sit .229-.235.

Left open: 2v2 (`--team-size 2`) and Hard lockShare, and a per-hero column in stun-lock.ts.
