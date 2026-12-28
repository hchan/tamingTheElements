---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---

# Ability, trap and hero words match the live rules

## Goal

Every ability, trap, Snag and hero sentence a player reads is true under the live rules. Words only: no rule, number, id or event changes.

## Files

- src/core/data/text-ids.ts
- tests/repo/ability-words-match-rules.test.ts
- src/ui/screens/guide-data.test.ts

## Acceptance

- A guard test runs the real rule behind each changed sentence and fails on the old words.
- No golden, baseline, fixture or SIM_VERSION change.

## Outcome

Fire: only Fireball, Crimson Fire, Fire Blast and a Fire Bomb end a Puddle, a Gust, a Rime Urchin, a Resonance Chime or a Gnarlroot, and the words now name them. Echo's Chime hurts on both rings, the Stone Shell fades after 6 s, the Brine Leech costs health and only a Water hero's shot puts the Ember Flutter out. Five hero blurbs (Kindrel, Nykra, Glimmaw, Ouroth, Abyssor) no longer promise a reach or a bite they lack. The nine guard cases all failed on the old words.
