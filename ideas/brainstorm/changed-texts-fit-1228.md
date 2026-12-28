---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
---

# Recently changed Help, hero, gem, ability and lesson texts fit on screen

## Goal

Every text that got longer or changed in the last two days is fully readable at 1280x720 and 1920x1080, at the default and the Largest Display Size: nothing cut off, overlapping, broken off alone in a chip or button, or scrolling sideways, and the Versus Fight button stays reachable.

## Files

- src/ui/styles
- src/ui/screens

## Acceptance

- A browser pass measures and pictures Help, the hero panel, the World Tour intro and Challenges card, the pause menu and lesson cards.
- Each fault fixed has a test that fails on the old code. No faults is a valid result.
