---
status: done
added: 2026-11-29
---

# Hero life varies widely (Sindarosa 286, Curomo 542, Rokcore 321, Echo 675)

status: idea
added: 2026-11-19

Severity: minor (balance)
Size: M

Repro: start 1v1 with `?manual=1&seed=7&hero=X&foe=Y` for each pair and compare the HUD Life values.

Screenshot: /Users/henry.chan/tamingTheElements/.claude/worktrees/agent-a77c3dce6b1857aa7/.scratch/qa-r125/10-1v1-fire-1280-a.png and /Users/henry.chan/tamingTheElements/.claude/worktrees/agent-a77c3dce6b1857aa7/.scratch/qa-r125/10-1v1-earth-1280-a.png

Suggested fix: run `balance:compare` and decide whether the spread is intended. If it is, show a role hint (glass cannon, tank) on the picker.

triaged: 2026-11-21 real, large: balance decision (balance:compare plus design call). Plan: Opus planner with the balance baseline.

## Plan note (idea-b61, 2026-11-27)

Needs Opus plan. Not closed: the fix is a balance and sim-data decision, so no code was changed.

- Source: `maxHealth` is per hero in `src/core/data/characters.ts` (Curomo 100, Echo 100, Rokcore 120, Sindarosa 100). The HUD value is the level-scaled figure from `scaledMaxHealth` in `src/core/rules/progression.ts`, so the 286 to 675 spread comes from the scaling and the `maxHealth` base, not the picker.
- Decision needed: is the spread intended? Run `pnpm balance:compare` against `tests/fixtures/balance/baseline.json` and the 1v1 win rates first.
- If it is a retune: changes `src/core/data` and the balance baseline, so it needs `determinism-reviewer`, a `version.ts` bump, and a stated reason for any `balance:record`.
- If it is intended: the fix is UI only (role hint on the picker). That is a separate small item.

## Closed (2026-12-01)

UI half shipped: [hero-life-spread-hint](../done/hero-life-spread-hint.md). Sim half (optional life equalise) is its own idea: [life-equalise-optional](../brainstorm/life-equalise-optional.md). Closing this report.
