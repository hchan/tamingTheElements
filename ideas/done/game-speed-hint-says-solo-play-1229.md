---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# Game speed hint names the fights it changes

## Goal

Settings, Game speed, said "Faster battles for solo play". The setting also speeds a two-player fight on one device.

## Outcome

The hint now reads "Speeds up fights on this device, two players included. Online matches and replays always use Normal." Test
`src/ui/screens/settings-speed-hint.dom.test.ts` (failed before the fix).
