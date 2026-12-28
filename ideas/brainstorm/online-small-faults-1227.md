---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
class: bug
---

# Smaller Online faults on bad connections still need plain words

## Goal

Left over from online-bad-connection-1227. Reproduce each in a test, then fix it if a player would notice:
a reload mid-fight says nothing; Ready while disconnected talks over the reconnect line; leaving on the hero pick
screen reads as a dropped connection; a line is cut off under the ended arena at 960x540; the standing-fight line may
not fit a match that has not started yet.

## Files

- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-quick-logic.ts`
- `src/game/app/online-quick-model.ts`
- `src/game/app/online-quick-deps.ts`
- `src/game/app/online-links-kit.ts`
- `src/game/app/online-small-faults.dom.test.ts`
- `src/ui/styles/online-ended.css`
- `docs/ONLINE-CLIENT.md`

## Progress

- 2026-12-27: claimed.
- 2026-12-27: all five reproduced and fixed with tests; browser pictures queued on the PC.

## Outcome

Not done yet.
