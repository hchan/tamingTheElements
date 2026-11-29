---
status: idea
added: 2026-11-29
size: S
sim: no
---
# Brainstorm stale sweep, third pass

Second pass (brainstorm-stale-sweep-2) left unaudited the merged slugs with open-work markers: ability-telegraphs, menu-cleanup, audio-and-music. Check each against `git log --grep` and the code; move to `ideas/done/` only where no open remainder exists, add a Progress line citing the merge, fix relative links broken by the move (tests/repo/ideas-links.test.ts), and run gate:commit. Skip sf-super-cinematics, replays-and-training and the known-red files.

Files: ideas/ moves only. Acceptance: ideas-queue and ideas-links tests green.
