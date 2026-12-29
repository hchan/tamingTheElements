---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: qa
---
# Sweep player-facing text built from parts

## Goal
The two-player result line read "Player 1 (Fiara (fire))": a label with its own brackets put inside brackets. Look for
the same class wherever player-facing text is built from parts (results pages, Tour cards, match card, achievements,
garrison and hero detail, screen-reader status lines): nested brackets, doubled or missing punctuation, doubled words,
wrong singular or plural, "a" before a vowel, "undefined" or "NaN", raw slugs, banned player words.

## Outcome
One fault: the screen-reader line "Your Grave Tusks is armed." now reads "Your Grave Tusks are armed." (also with
"Player N's"). Test: `src/game/a11y/announcer-words.test.ts`.

A temporary sweep rendered the real views and builders: Versus results, Tour cards, bonus, challenge and share lines,
round and match cards, board lines (1809 distinct strings); announcer, career results, hero detail and panel, help,
guide, garrison, objectives, hints, board end cards, online lines (2153 distinct strings). Other flags were false
positives or settled legacy wording ("XP gained : N", "Addtional info", "Project grows"), left as they are.

Seen and left: lore typos in the static legacy blurbs of `src/core/data/text-ids.ts` ("inPria", "guardions", "their
desire is now rule Pria", "born in molten", "neither sleep or rest"). Not text built from parts.
