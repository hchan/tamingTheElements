---
status: done
added: 2026-12-23
priority: medium
size: M
sim: yes (dark: AI knob ships off, no SIM_VERSION bump, no golden re-record)
class: feature
---

# Assist AI rules, S12 of mvc-assist-sim-chain

Parent: [mvc-assist-sim-chain](../brainstorm/mvc-assist-sim-chain.md) (FUN-DESIGN 2.31b).

Normal and Hard call an assist (Cmd.assist, bit 17) under fixed conditions; Easy never. Dark: `ARCADE_AI_ASSIST_ON` is false, so no command changes.

- `src/core/agents/scripted-ai/arcade-assist-call.ts`: pure `assistCall`, no RNG, no memory (model: `arcade-hyper-chain.ts`).
- `ArcadeView.assist` (observation.ts) added only when the assist block exists (yAssist Arcade), so flag-off views keep their key set.
- Wired in `ArcadeTactics` behind the knob; ledger row in docs/design/dark-flags.md.

acceptance: `git diff --exit-code tests/fixtures`; classic-hash-pins and dark-flags ledger green; new tests fail without the change.

## Outcome

Built dark. Tests: `src/core/agents/scripted-ai/arcade-assist-call.test.ts` (knob off, Easy never, Normal/Hard press, one-failing-condition table, pipeline), `src/core/agents/observation-assist-view.test.ts` (view key present only with yAssist Arcade), `tests/repo/arcade-assist-ai-dark.test.ts` (full 2v2 yAssist match with the knob mocked on, shipped streams equal the yAssist-off run, goldens re-record byte for byte). Follow-up: `assist-s12b-kind-trigger-1223`.
