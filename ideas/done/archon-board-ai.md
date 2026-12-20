---
status: done
added: 2026-11-12
priority: medium
---

# Board-level AI

Source of the idea: Archon II. If the strategic board is built, the AI needs a planner: protect adepts, hold power points, summon by cost; a separate agent from the arena AI.

## Findings (2026-11-28, scoping only, no code)

- Not done and not buildable yet: there is no board code anywhere (`git grep -il archon -- src tests` finds only `src/game/audio/arcade-cues.ts`). The AI plans over board state (pieces, power points, adept/summon costs, light/dark cycle) that does not exist; [archon-board-layer](../done/archon-board-layer.md) is `blocked-by: design approval`, and [archon-board-paper-prototype](../done/archon-board-paper-prototype.md), power-points and adept-summons define the inputs.
- No slice exists entirely outside `src/core`: the arena AI contract (ADR-0008, `src/core/agents/agent.ts`, `observation.ts`, `scripted-ai/`) is core, and a board planner must be deterministic (seeded sfc32, no Date/Math.random) for replay/online, so it belongs in a new `src/core/board/` (pure TS, no Phaser/DOM).
- Proposed shape for the Opus planner: `src/core/board/board-ai.ts` exposing `chooseBoardMove(boardObs, rngStream, difficulty) -> BoardCommand`, a separate agent from the arena agent (a board agent interface mirroring ADR-0008, not the per-tick one). Heuristics in priority order: protect adept (threat map), hold/contest power points, summon by cost vs magic, attack only where the arena-fight win estimate (from `sim:match` / `balance:compare` per hero pair data) is favourable.
- Files to name: new `src/core/board/{board-ai.ts,board-ai.test.ts,index.ts}`, export in `src/core/index.ts` (append-only), `docs/REPO-MAP.md` row (a test pins it), `docs/ARCHITECTURE.md` and a new ADR. Tests: same seed gives same move, never-illegal-move property test, scripted scenarios (adept threatened, power point free, low magic).
- SIM_VERSION/golden impact: none expected (SIM_VERSION is 122; the board layer sits above the fight sim and its state is not in the sim hash), provided the board never writes `SimState`. Any change to fight start conditions (terrain or hp carry-over from the board) would be sim-changing and needs a bump plus golden re-record.
- Follow-ups (max 2): (1) after the board layer design is approved, an Opus planner for the `src/core/board` AI above; (2) that planner should first confirm whether board state is serialised in the save format (`src/core/save/v1.ts`) and replay, since the AI must be reproducible there.

## Progress (2026-11-29)

- DONE (2026-12-10, commit 9c31bdd0c): board planner `src/core/board/board-ai.ts`.

Moved back to brainstorm (stale sweep): scoping only, no code and no agent holds it. Blocked by [archon-board-layer](../done/archon-board-layer.md) (design approval); nothing buildable until the board state exists.

## Pool-check note (2026-11-30, ideas-hygiene-1130b)

The merge only added findings; the board AI itself is unbuilt and blocked by archon-board-layer. False positive of pool:check "merged but not moved".

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- DONE (2026-12-10, commit 9c31bdd0c): the board AI itself, `chooseBoardMove` in `src/core/board/board-ai.ts`.

## Progress (2026-12-10, archon-board-ai)

DONE: `src/core/board/board-ai.ts` (`chooseBoardMove(state, rng, difficulty)`) with `board-ai.test.ts`. Not exported from `src/core/index.ts` (slice C owns it); `tools/sim/board-paper.ts` still has its own greedy mover (optional follow-up). No sim change.

## Outcome

DONE 2026-12-20: `chooseBoardMove(state, rng, difficulty)` in `src/core/board/board-ai.ts` (commit 9c31bdd0c), tested by `src/core/board/board-ai.test.ts`. No sim change.
