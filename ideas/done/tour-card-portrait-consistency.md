---
status: done
added: 2026-11-27
---

# Tour card: painted portraits and flat main card

Source: QA r49 (r47 #10, r48 #9, r48 #12), triage in ideas/done/qa-r49-findings.md.

The World Tour stage card (`src/ui/screens/tour-select.ts`, portrait pick at about line 51) mixes art styles: Sindarosa and the others show painted portraits, while Wispera and Echo fall back to blurry sprite portraits on a flat purple panel (`tour-card5.png`). The main card background is still flat purple.

Next step: art-director call on baked or painted portraits for Wispera and Echo, then a card background with the element tint. Art gate applies; no sim change.

Acceptance: real-game screenshot of the Tour card for each foe, all three foes in one card read as one style.

Shipped: every Tour card face (foes and own team) now uses the painted Large portrait on an element-tinted plate, so all three foes read as one style; test tour-select.dom.test.ts, screenshot .scratch/remote-e2e/20261128-064657-short-30c751/report/data/7802f35230bafb4bbe1b8665b8baf1f90fd0559f.png (idea-b66).
