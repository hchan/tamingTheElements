---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
---

# Every picture, sound, font and data file the game asks for should exist at that exact address

## Goal

Find every address the shipped game builds for a picture, sound, font or data file that has no matching tracked file under `public/` (case exact, as the live site reads it), or that shows a fallback where the art exists. Fix what a player would notice and add a guard test against `git ls-files public`.

## Files

- tests/repo/every-picture-and-sound-exists.test.ts
