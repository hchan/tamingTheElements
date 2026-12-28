---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---

# Recently changed Help, hero, gem, ability and lesson texts are readable at 1280x720 and 1920x1080

## Goal

Every text that got longer or changed in the last two days is fully readable at 1280x720 and 1920x1080, at the default and the Largest Display Size: nothing cut off, overlapping, broken off alone in a chip or button, or scrolling sideways, and the Versus Fight button stays reachable.

## Files

- ideas/done/changed-texts-fit-1228.md
- src/ui/screens/hero-panel.ts
- src/ui/screens/hero-panel.dom.test.ts
- src/ui/styles/main/19-tour-stage.css

## Acceptance

- A browser pass measures and pictures Help, the hero panel, the World Tour intro and Challenges card, the pause menu and lesson cards.
- Each fault fixed has a test that fails on the old code. No faults is a valid result.

## Outcome

No fault found in the changed texts. Two small older things noticed on the way were fixed: the hero panel said "Snag (Snag)" and now says "Snag" (test in `src/ui/screens/hero-panel.dom.test.ts`), and the stage card's Main Menu label sits in the middle of its box, level with Fight. A temporary browser spec (since removed) measured overflow, boxes left, text overlaps and broken words on the PC, and the pictures of what it flagged and of one normal case per screen were looked at.

Covered at both sizes and both resolutions: Help (default and every section open), the guide, the hero panel with Details and the lesson block open for all 24 heroes in Versus and the World Tour picker, the Challenges and resume cards and the stage card. The Versus Fight, Start tour and stage Fight buttons were reachable everywhere. New players start at Largest; Medium is the preset the settings form calls default.

Fight screens (pause, give up, lessons 1 to 11, the Treenoc drill card): Largest at both resolutions, Medium at 1280x720 only.

Flagged and judged harmless: a Controls table header wrapping, the weather preview art overflowing its box, the hidden skip link, and picker rows scrolled under the header or footer.

Noticed, not a fault of the changed words, not changed:

- In a lesson the highlight ring of the second box covers the first letter of the "Ember Flutter 0/2" trap label, which is already squeezed very small (drawn by the action bar).
- On the stage map the dashed path crosses the first characters of some locked labels.

Unproven: text drawn on the game canvas is not measured, only looked at. Other heroes' drill cards, the first-fight tips card, online texts, settings notes and gamepad wording were not looked at.
