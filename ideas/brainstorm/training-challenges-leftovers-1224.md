---
status: idea
added: 2026-12-24
sim: no
size: S
priority: medium
class: bug
---

# Finish what the Training and Challenges truth checks left open

## Problem

Left open by [training-mode-truth-check-1224](../done/training-mode-truth-check-1224.md) and [challenges-replays-truth-check-1224](../done/challenges-replays-truth-check-1224.md): "Last move" never reports a Super; a finished combo looks live; Player 2's input column always reads "no input"; clip recording counts paused time; "Dummy: Playback" with no clip just stands; challenge results are not announced; Survival claims a new best with storage blocked; the Daily best can rank a quicker defeat above a longer one; "Choose File" overlaps the Player 1 input column; the carried-life card text is silent about round 1.

## Fix

Reproduce each, then fix in the view or model layer only (no `src/core`).
