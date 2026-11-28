---
status: in-progress
added: 2026-11-15
sim: yes (AI + CC durations, goldens) | size: big | blocked-by: none; selfCc/foeCc observation fields already exist in src/core/agents/observation.ts, so remaining work is AI use + retune + default-on
---

# Crowd control: AI reads CC, then retune before default-on

CB0-CB5 are merged with `withCrowdControl` off by default (`?ff=cc` turns it on in dev). Tournament (AI level 3, 16 seeds, flag on): Morblass 67.0 (limit 65), Pax 40.3, Echo 41.5, Curomo 41.5, Lavax 58.0, Cyclonius 55.1.

- Add AI observation fields (`selfCc`, `foeCc`) so the scripted AI quick-rises, mashes out of daze, cleanses silence and stops spamming into DR immunity.
- Re-run the tournament after the AI change, then retune durations (`DAZE_TICKS`, DR) until all races sit in band.
- Add a `ccResisted` (DR) case to the `arcade-cc` golden.
- Only then flip the default: SIM_VERSION bump, re-record goldens and baselines with the reason.
- View lane CA3-CA7 still to do (poses, overlay, strips).

Status: partly built: selfCc/foeCc observation fields and src/core/agents/scripted-ai/arcade-ai-cc.ts exist; remains: retune DAZE_TICKS/DR, ccResisted golden case, default-on flip, view lane CA3-CA7.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

## Findings (2026-11-28, scoping pass, no src change)

Status check, measured on main 078ddd9c5:
- AI observation is DONE, not remaining: `ArcadeView.selfCc/foeCc/foeCcImmune/slotCc` (src/core/agents/observation.ts), `ccEscape` (mash daze, quick-rise) and `ccAvoidImmune` (DR) in src/core/agents/scripted-ai/arcade-ai-cc.ts, wired in arcade.ts/arcade-ai.ts (silence cleanse), covered by cc-ai.test.ts. Flag-off input unchanged.
- Flag still default-off (`flags.ts` withCrowdControl: false). `--cc` exists in `tools/sim/run-match.ts` for tournaments.
- Remaining: (1) retune, (2) `ccResisted` case in `tests/fixtures/replays/arcade-cc.replay.json` (0 occurrences today; generator `ccScript()` in tools/gen/arcade-moves.ts), (3) default-on flip + SIM_VERSION bump + golden/baseline re-record, (4) view lane CA3-CA7 (no source hits for CA3 outside this file; art/view work, not sim).
- Current CC data (src/core/data/arcade.ts): DAZE 50, grace 10, mash 3, min 24, ICED 30, DOWN 30, SILENCE 60, DR reset 200. Only riders: tornado (daze), ice-blast/icicles/ice-shock (iced, chilled foe only), ground-shock (downed). So CC touches only Cyclonius, Morblass/Ishimi-line water, Pax; the idea's "all races in band" is mostly about those three.
- Tournament, Arcade, AI 3, 4 seeds (264 matches, 12 races, about 45 s each; small sample, noise about +-7 pts):
  - flag off: pax 68.2, echo 65.9, wispera 59.1, ishimi 56.8, treenoc 56.8, curomo 52.3, morblass 50.0, fiara/lavax/rokcore/sindarosa 38.6, cyclonius 36.4.
  - `--cc`: ishimi 61.4, morblass/treenoc/wispera 59.1, echo 56.8, pax 47.7, sindarosa 45.5, curomo/cyclonius/fiara 43.2, lavax/rokcore 40.9.
  - CC lowers Pax (-20) and raises Morblass (+9), Cyclonius (+7) and Ishimi (+4); spread narrows (max 61.4 vs 68.2). The idea's 16-seed numbers (Morblass 67.0 over 65 limit) predate the AI work; re-measure with 16 seeds before retuning. Note: different roster (12 races) than the idea's list.
- Pax drop is the signal to check: Ground Shock knockdown now gives the foe quick-rise/wake invulnerability (WAKE_INVULN 12) which probably removes his old combo follow-up; retune knob DOWN_TICKS / QUICK_RISE_* before DAZE.

Scope of the follow-up (sim: yes, goldens: arcade-cc replay + every Arcade golden/baseline on flip): needs an Opus planner (src/core data, SIM_VERSION, goldens, balance baselines). Not started here.
