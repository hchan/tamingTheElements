---
status: done
priority: medium
added: 2026-11-12
---

# Summon heroes with upkeep

Source of the idea: Archon II. Archon's adepts summon elementals and demons with a per-turn upkeep. In the arena: a hero spends magic to summon a short-lived ally or turret (fits the bomb and trap idea) that costs upkeep and vanishes when magic runs out.

## Progress

2026-11-29 read-only gap audit (docs only, no sim edits; sim hold on). Status of the idea stays `idea`; every OPEN slice below is blocked on a sim slot except slice B.

### Gap table

| Piece of the idea | State | Evidence | Kind |
|---|---|---|---|
| Short-lived placed thing owned by a hero, with cap and cooldown | exists (traps, not summons) | `src/core/data/arcade-traps.ts:38` (`TrapKind` 1-4), `:44` `TRAP_LIFE_TICKS`, `:61` `TRAP_COOLDOWN_TICKS` 500, `:62` `TRAP_TEAM_MAX` 2; table `TrapF` at `:109` | sim (shipped) |
| Expiry on a timer ("vanishes") | exists | `systems/arcade/trap.ts:97` sets `endAt = tick + ARM + TRAP_LIFE_TICKS[kind]` | sim (shipped) |
| Fade and quickening of the last ticks of life | exists | `src/game/fx/trap-view.ts:62-74` (`armLeft`, `lifeLeft`, `trapAlpha`, `trapPhase`); `trap-paint.ts:11` (`urgency`) | presentation (shipped) |
| Mobile or chasing ally (summon that fights) | missing | `git grep -niE 'minion|summon' -- src` has no hit; designed only in `docs/design/signature-traps.md:5` (minion = trap entity with `chase`/`follow` flag) and `docs/design/action-bar-kits.md:57-66` (new `minion` kind; HP tithe) | sim |
| Per-hero summon kind (Brine Leech, Ember Moth, ...) | missing | `trapKindOf` (`trap.ts:36`) returns the hero's element, not a hero-specific kind; see the `signature-slot3-*` ideas | sim |
| Magic pool spent to summon | missing | no mana/magic field in `src/core` (`git grep -niE 'mana|magic' -- src/core` only the net handshake constant); `archon-magic-resource.md` is `sim: yes`, blocked on design | sim |
| Upkeep drain per tick, summon vanishes at 0 | missing | no per-tick drain system; `action-bar-kits.md:66` picks cooldown + cap + HP tithe instead of mana | sim |
| Summon can be hit, Snagged or removed | missing | no minion hp; traps have no hp (`TrapF` has kind/x/y/team/armAt/endAt/owner only) | sim |
| AI usage rule for summons | missing | no AI path for minions (design only, `action-bar-kits.md:120`) | sim |
| HUD readout of upkeep (drain bar, remaining life per summon) | missing | trap life is only a fade on the trap itself; no HUD element reads `lifeLeft` (`trap-view.ts:62`) | presentation |
| Board-level adept summoning (the true Archon II form) | missing | no board code; epic `ideas/epics/archon-board-game.md` AR-2 (SIM, OWNER-GATED, after AR-1) | sim |

Summary: the arena already has "temporary thing with cap, cooldown, lifetime and a dying-fade"; the missing part is entirely sim (mobile minion entity, upkeep or HP-tithe rule, AI). The cheap Archon-flavoured upkeep design is already chosen in `action-bar-kits.md:66` (cooldown, cap, HP tithe) rather than a mana pool, so `archon-magic-resource` is not a prerequisite for the arena form.

### Follow-up slices

- DONE slice A (moved to [archon-adept-minion-foundation](../brainstorm/archon-adept-minion-foundation.md), where it is tracked; was: sim yes, Opus plan): minion foundation, one `minion` trap-table kind with `chase` flag, per-kind life/cooldown tables, summoner HP tithe as upkeep; no per-hero rows yet. Shares the slot with `signature-slot3-*` and `summon-temporary-minions`; do those as one chain, not twice. Files: `src/core/data/arcade-traps.ts`, `src/core/sim/systems/arcade/trap.ts` (split a `trap-minion.ts`), `state.ts`. Needs SIM_VERSION bump and golden re-record with a stated reason.
- DONE slice B (2026-11-29, branch trap-life-pips: `src/game/fx/trap-life-pips.ts` + test, mounted from `trap-view.ts`, screenshot checked; was: sim no, READY BRIEF, presentation only): summon/trap lifetime readout on the HUD, so an upkeep-style countdown exists before minions land.
  - Goal: a small per-team strip near the action bar showing each live own trap as a draining pip (remaining life / total life), turning amber in the urgent last ticks (same threshold as `trapPhase` urgency), reduced motion = no pulse.
  - Files: new `src/game/fx/trap-life-pips.ts` (+ `.test.ts`), a call site in the existing HUD or `trap-view.ts` (read `ar.traps` already exposed to the view, no new view fields); `docs/REPO-MAP.md` append-only row (single holder of that shared file).
  - Tests: pure function `pipFractions(traps, tick, team)` unit-tested (empty, armed-not-yet, near-expiry, other team filtered); `pnpm exec vitest run --project dom` for the draw call; no e2e needed beyond `pnpm e2e:smoke`.
  - Acceptance: `gate:fast` green; no file under `src/core`; real-game screenshot of a placed trap with a draining pip; Player-facing text avoids the words Classic/Arcade/ruleset/Capture.
- DONE slice C (moved to [archon-adept-minion-ai-and-hits](archon-adept-minion-ai-and-hits.md), done; was: sim yes, blocked on A and owner decision): AI usage rule and hit/Snag interaction for minions, then per-hero rows (one element family per batch, as `action-bar-kits.md:120`). The board form (adepts summoning pieces with per-turn upkeep) stays in epic AR-2 behind `archon-board-layer` and `archon-power-points`.

## Findings (2026-11-30)

Merged work was audit/design note only; remaining slices split into S ideas: archon-adept-minion-foundation, archon-adept-minion-ai-and-hits.

## Outcome

Slice B shipped and is pinned by `src/game/fx/trap-life-pips.test.ts` (pipFractions: empty, arming, draining, urgent, minion kind skipped). Slices A and C were split into their own ideas (see Findings); the board form stays in epic AR-2 of `ideas/epics/archon-board-game.md`.
