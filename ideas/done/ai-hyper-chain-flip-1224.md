---
status: done
priority: medium
added: 2026-12-23
parent: mvc-team-meter-and-dhc
sim: yes
size: M
blocked-by: ai-hyper-chain-knob-override-1224
---

# Normal and Hard AI chain supers

## Problem

Players can chain partner supers; the AI never does.

## Proposed fix

Measure 2v2 at 64 seeds with the knob on against off (coordinator-run). If every hero stays within 5.0 pp, flip `ARCADE_AI_HYPER_CHAIN_ON`, bump SIM_VERSION and re-record goldens and the baseline with that reason. Otherwise record NO-GO and leave it off.

## Test

The default-off pin in the `arcade-hyper-chain` tests becomes default-on; Easy still never chains.

## Outcome

NO-GO, measured 2026-12-24. `ARCADE_AI_HYPER_CHAIN_ON` stays false; players can still chain supers. No sim change.

2v2, scripted Hard against Hard, 24 heroes, 64 seeds, 17664 matches a side, on the PC at `ba345f30d`; the only difference was `TTE_AI_KNOBS=hyperChain`. About 1472 games per hero, so a difference has a standard error of about 1.8 pp.

Four heroes moved more than the 5.0 pp limit: cyclonius 45.4% to 53.7% (+8.3), nykra 44.2% to 51.3% (+7.1), zephra 52.0% to 57.6% (+5.6), hyalia 53.6% to 48.5% (-5.1). Next: glimmaw -5.0, wispera -4.9. The gap between the best and worst hero barely changed (12.9 pp off, 12.7 pp on).

To try again, first find why the chain favours cyclonius and nykra (for example chains with a high combo floor, or a limit of one chain a round), then measure the same seeds.
