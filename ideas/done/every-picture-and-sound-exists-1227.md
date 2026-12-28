---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
---

# Every picture, sound and data file the game asks for is at that exact address, and a test keeps it so

## Goal

Find every address the shipped game builds for a picture, sound, font or data file that has no matching tracked file under `public/` (case exact, as the live site reads it), or that shows a fallback where the art exists. Fix what a player would notice and add a guard test against `git ls-files public`.

## Files

- tests/repo/every-picture-and-sound-exists.test.ts

## Outcome

Clean: the audit found no new fault a player would see, so only the guard test was added. The known fault (two ability icons showing a letter in the hero panel) is fixed on another branch and is not covered by this test.

Checked: manifest, hero sheet and splash addresses against `git ls-files public`; hero faces, portraits and board pieces; arena and tour backdrops; action bar icons, status rings, cut-ins, knockout and victory pictures (both directions, so art that is present but unlisted fails too); ability sprites; stylesheet and literal code addresses. A production build with the live base path prefixed every absolute stylesheet address. The game ships no font files.

Left as they are:

- `manifest.generated.json` names `img/map/priaUnbalancedLarge.png`, which does not exist. Nothing requests it; the test lists it as the one exception.
- `public/assets/img/hud/ability-icons/` is the older icon set and the game does not load it.
- Designed fallbacks: showcase cut-outs behind `VITE_SD_ART`, cut-in band for Fiara, Cyclonius and Echo, the fallback result card for heroes without a victory or knockout picture, synthesised sound where there is no sample, and the optional `<sprite>Loop` strips.

Not automatic: a new piece of code that builds an address from a name needs its inputs added to the test.
