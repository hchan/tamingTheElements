---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
---

# A player's own keys, volume and high contrast hold in Training, replays and Online

## Goal

Earlier checks covered these settings in ordinary fights; in Training, the replay viewer and Online they were checked only by reading the code.
In the real game (headless, PC), rebind movement and two attack keys, turn volume down, mute, and switch on high contrast and Reduce motion.
Then check Training, a watched replay, an Online match between two local pages and local two-player: the new keys act, the old keys do nothing,
the on-screen key labels and prompts show the new keys, and sound and contrast follow. Fix faults a player would notice, each with a failing
test. A clean result is valid.

## Files

- `src/ui/screens/key-bindings.ts` (read first)
