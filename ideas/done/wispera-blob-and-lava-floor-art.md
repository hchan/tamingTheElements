---
status: done
class: art
added: 2026-11-27
priority: medium
---
# Wispera reads as a grey blob; Fire floor lava lines hide Fiara (from qa-r65)

Art-only, carried since r64. Wispera is a grainy grey blob in the tour fight. The Fire floor lava-crack lines still hide Fiara's silhouette in the Hard passive probe.

Route through the art pipeline (art-director approval, then real-game screenshot). Not a code fix.

## Art director verdict (2026-12-17)

Round 1 REJECTED (near-identical). Round 2 (cc8c72b69) PARTIAL APPROVE: Wispera pale halo (+124% edge contrast) and Fiara lift 0.14 with cream rim (+65%), both visible in .scratch/shots/compare60.png, render-only, sheets untouched. Open: Fire floor lava-line art itself (untouched), Wispera inside the red foe-marker circle dims.

## Outcome

Shipped: merge c15c5c0bd (Wispera halo, Fiara lift, partial approve); Fire floor lava-line art left for the art server.
