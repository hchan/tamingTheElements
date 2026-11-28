---
status: in-progress
added: 2026-11-26
sim: yes (SIM_VERSION bump, baseline re-record) | size: big | blocked-by: balance:compare at load under 20 (seed-41 hold-out done 2026-11-28)
---

# Balance retune candidates after v119 (24 heroes)

Source: read-only analyst report on the recorded v119 baselines (seed 1 only; seed-41 hold-out not run; balance:compare not run). Any retune needs a SIM_VERSION bump, baseline re-record with a stated reason, and the split-agent flow (code+tests, measure, bump+docs, record at low load, band tests).


Source: recorded fixtures only, nothing re-recorded, nothing run. `balance:compare` was NOT run: load was 31-41 (limit "about 20"),
so it was not cheap. All numbers below are MEASUREMENTS from the recorded baselines (scripted vs scripted, aiLevel 3, Arcade).
Noise (estimate): 1v1 ~368 games/hero, SE ~2.6 pp; 2v2 ~184 games/hero, SE ~3.7 pp. 2v2 misses of under 4 pp are within noise.
Health: 1v1 4416 matches, 4 stalemates, 0 timeouts; 2v2 2208 matches, 1 stalemate, 0 timeouts.

Note: arcade-full-baseline.json is byte-identical in winRates to arcade-baseline.json (both 24 heroes, 4416 matches), so "1v1" and
"full roster" are the same data here; there is no separate legacy-12 Arcade view in the fixtures. baseline.json is Classic-12
(recorded 2026-11-10), not relevant to Arcade.

## Outside 45-55%

1v1 / full roster (18 of 24 outside; only abyssor .543, brazgor .462, curomo .454, echo .465, fiara .514, ishimi .462 inside):
- High: morblass .614, cyclonius .603, treenoc .590, hyalia .586, rokcore .582, sindarosa .573, glimmaw .567, lavax .567, zephra .553, umbrel .552
- Low: pax .372, wispera .386, durrok .399, kindrel .410, ouroth .425, nykra .440, quarrak .440, vortigal .442
- Style: melee mean .449, ranged .551; cross melee-vs-ranged .402 (SE .010). 5 of bottom 6 are melee, 5 of top 6 ranged.
  Gap by element: air -.150, fire -.119, earth -.071, water -.069.

2v2 (7 of 24 outside):
- High: ouroth .598, glimmaw .584, durrok .565
- Low: morblass .418, quarrak .435, vortigal .435, zephra .435
- Style flips: melee .518, ranged .482, cross .534 (SE .015). Fire gap +.080 is the largest.
- Inside but near the edge: sindarosa .451, hyalia .454, echo .467, pax .467.

## Ranked retune candidates (max 5)

1. morblass: 1v1 .614 (highest) but 2v2 .418 (lowest). A 19.6 pp swing between views. Evidence: both baselines. Docs note morblass
   already has 1.124x its 1v1 life in 2v2, so the lever is the 1v1 numbers (trim damage or life) and/or a higher 2v2 life factor.
2. pax: 1v1 .372 (lowest of 24, 5 pp under the band, ~4.8 SE under 50). Melee, so part of the melee-vs-ranged 1v1 gap. 2v2 .467 is fine,
   so raise 1v1 life/damage only (the 2v2 table is separate).
3. vortigal: low in both views (.442 / .435), ranged; the only hero low in 1v1 and 2v2 besides quarrak (.440 / .435).
   Consistent two-view signal beats a single-view one. Retune quarrak together as one 2-hero round, vortigal first.
4. ouroth: 1v1 .425 but 2v2 .598 (second-highest). Same divergence shape as morblass inverted: raise 1v1 power, trim 2v2 life factor.
5. glimmaw: high in both views (.567 / .584), ranged; the only hero above band in both. Small nerf. (cyclonius .603 1v1 is next
   if a sixth is wanted, but its 2v2 is .505, so single-view only.)

Structural note (not a per-hero item): the 1v1 melee/ranged gap (cross .402) is why 5 of the 6 weakest are melee. Per-hero fixes for
pax, wispera, durrok, kindrel are likely cheaper as one melee-wide 1v1 life/damage nudge than four tunings. Decide with the owner/coordinator.

## Caveats
- Single seed set (seed 1). The seed-41 hold-out was not run, so seed-dependent misses of 3 pp or less are not trustworthy.
- Prior R5 note (2026-11-25) had all heroes inside 45-55 on the released roster at v114; the v117/v118 stun nerf and R8 retune moved
  the spread back out (e.g. treenoc .492 -> .590, curomo .454 same). Confirms the stun nerf shifted balance; see commits 12fab59b, af537f0d.
- Any retune needs a SIM_VERSION bump and a baseline re-record with a stated reason (the coordinator and owner decide; not done here).
- No stalemate or timeout rise is visible (4 and 1, 0 timeouts), so no degenerate strategy signal.

## Findings (2026-11-28, measure-and-propose; nothing in src/core, goldens or baselines touched)

Context: the candidates above were measured at v119. main is now SIM_VERSION 122: v120 retuned 1v1 life (16 hpPm rows) and v122 scaled morblass's super (ARCADE_SUPER_PM 800). So most of the v119 list is already done; this re-measures on v122. No `docs/BALANCE-24-REPORT.md` exists on main. `balance:compare` was not run (full 16-seed tournament); instead the recorded v122 baselines (seed 1) were read and a seed-41 hold-out was run: `sim:match --tournament --roster full --ruleset arcade --ai-level 3 --agents scripted,scripted --max-ticks 18000 --seeds 4 --seed 41` (1v1, 1104 matches) and the same with `--team-size 2 --max-ticks 36000 --seeds 2` (2v2, 552 matches).

Noise (estimate): recorded 1v1 ~368 games/hero, SE ~2.6 pp; seed-41 1v1 ~92 games/hero, SE ~5 pp; recorded 2v2 ~184 games/hero, SE ~3.7 pp; seed-41 2v2 ~46 games/hero, SE ~7 pp (2v2 hold-out is a weak signal, only consistent direction across both seeds counts). All numbers below are MEASUREMENTS of those runs; the reading of them is an estimate.

### 1v1 (v122)
- Recorded baseline: 24 heroes span .454 (fiara) to .576 (morblass). Outside 45-55: morblass .576, umbrel .543/glimmaw .542 inside; only morblass is above 55 and nobody is below 45 (fiara .454 is the lowest). pax .372 (v119) is now .505, so the v120 life retune fixed the 1v1 melee gap on that hero.
- Seed-41 hold-out (4 seeds): spread .424 (lavax) to .587 (zephra); morblass .533. Heroes at or above 55 on seed 41: zephra .587, echo .565, kindrel .565 (but .526/.486/.519 recorded, so seed noise); lavax .424 vs .530 recorded is also noise-sized (2 SE).
- Two-seed averages: morblass .554 (still the top, both seeds above .53), zephra .556, kindrel .542, rokcore .531; lowest fiara .456, quarrak .456, brazgor/ouroth/durrok/treenoc ~.472.
- Verdict: 1v1 is inside the 45-55 band for 23 of 24 on the recorded baseline; no 1v1 retune is justified except possibly morblass, already trimmed by v122.

### 2v2 (v122)
- Recorded: glimmaw .601 and ouroth .587 high; durrok .435, quarrak .435, vortigal .440, zephra .440, morblass .424, pax .451, sindarosa .457 low.
- Seed-41 (weak, SE ~7 pp): glimmaw .652, nykra .652, abyssor .630, curomo .630 high; ishimi .326, rokcore .348, umbrel .348 low. Same direction on both seeds: glimmaw high (.601/.652), morblass low (.424/.435), quarrak low (.435/.457), vortigal low (.440/.435), pax low (.451/.435), ouroth high (.587/.543).
- 2v2 two-seed averages: glimmaw .627 (clear high), ouroth .565, nykra .598/abyssor .579/curomo .568 (one-seed-driven jumps, ignore); lows morblass .429, ishimi .399 (seed 41 only), vortigal .438, echo .440, rokcore/umbrel ~.44 (seed 41 only).

### Ranked proposals (every one needs a SIM_VERSION bump above 122, a stated-reason baseline re-record, and the split-agent flow)
1. glimmaw 2v2 nerf (Arcade 2v2 team life row, about -3% to -4%): the only hero high in 1v1 (.542, near top 3) and 2v2 (.601 recorded, .652 hold-out). Estimate: -3% life moves it about 2 to 3 pp. Re-measure at 16 seeds before recording.
2. morblass 2v2 life up (2v2 team life factor, +4% to +5% on top of the existing 1.124x): lowest in 2v2 on both seeds (.424/.435) while 1v1 is still the highest (.576/.533). Do NOT touch 1v1 (v122 just moved it); a 2v2-only life raise is isolated from 1v1.
3. ouroth 2v2 life trim (-2% to -3%): .587/.543 in 2v2, .476 in 1v1. Divergence is the same shape as morblass inverted; modest because the hold-out is closer to 55.
4. quarrak + vortigal + pax 2v2 life up (+2% to +3% each, one round): all three low on both 2v2 seeds (.435-.451) with 1v1 in band. Weakest evidence (within about 1 SE of 45); do last or skip.
5. Not proposed: any 1v1 melee-wide nudge (the structural note above is obsolete: v120 life retune closed it); fiara/quarrak 1v1 (.454/.465, inside noise of 45).

### Blockers / gaps
- Hold-out sample is small by design (load); a 16-seed `balance:compare` on a lower-load window is needed to confirm items 1-3 before any bump. Stalemate and timeout counts were not extracted from the hold-out JSON (the tournament output has no endReasons field); recorded baselines still show 4 and 1 stalemates, 0 timeouts at v119.
- The `blocked-by` line in the header (seed-41 hold-out) is now satisfied; `balance:compare` at load under 20 remains.
