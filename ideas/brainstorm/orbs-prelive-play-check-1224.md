---
status: idea
added: 2026-12-24
priority: high
class: visual
sim: no
size: M
---

# orbs-prelive-play-check-1224

Goal: play Orbs in the real game with `MAGIC_ENABLED` on (throwaway local branch) and fix display bugs before go-live

Files: a throwaway Playwright spec (not committed to the hand-over branch) and the display files the findings point to

Test: each fix has a test that fails without it

Acceptance: real-game 1280x720 shots looked at; no overlap between the orbs and other HUD parts; the switch stays off; `magic-golive-proof-1224` stays open for after go-live
