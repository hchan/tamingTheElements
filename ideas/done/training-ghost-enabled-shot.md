---
status: done
added: 2026-12-01
---
# Training Ghost row: screenshot of the enabled state

Sim: no. Size: S.

The merged single Training Ghost row was only screenshot in its disabled state (no saved replay in the e2e run). The enabled walk (Off -> Newest P1 -> P2 -> Replay 2 of 2 ...) has no real-game screenshot.

Goal: extend tests/e2e/training-panel.spec.ts so a run saves a replay first, then clicks Ghost, asserts the value text and captures a screenshot.
