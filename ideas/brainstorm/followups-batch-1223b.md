---
status: idea
added: 2026-12-23
priority: medium
---
# Follow-ups batch 1223b

Follow-ups from finished builders on 2026-12-23. Item 5 (freeze rider NO-GO) was already filed: [archon-freeze-heal-remove](archon-freeze-heal-remove.md) slice B carries the NO-GO re-measure (Nykra +6.9 pp 1v1), so it is not repeated here.

- [ ] **PC-back owed checks (minion AI dark rule, luminance chip).** Evidence: `src/core/agents/scripted-ai/arcade-minion-strike.ts` merged without `check:builder --pc-only` because the 4060 was off; `src/game/hud/luminance-chip-view.ts` merged without a real-game screenshot or a failing-without-change proof. When the PC returns: run `check:builder --pc-only` on main for the minion rule; take a real-game screenshot of the luminance chip (under `.scratch/shots/` or docs/qa/) and revert the view by checkout to see its test fail. Test idea: none new, these are owed runs.
- [x] **Pool undercounts builders whose background sim still runs.** Done: tests/repo/pool-live.test.ts. Evidence: the Stop hook and ListAgents show builders as "completed" while their own background sim is still running (echo chime, freeze tuning, magic Fiara builders on 2026-12-23), so the pool looks short. Proposal: `pool:check` counts a builder live while its worktree has a running cpu-slot holder or waiter. Test idea: a tools/ci unit test feeding a fake slot table with a holder in worktree W and asserting the live count includes W's builder.
- [x] **mq-add says "no ran-on line found" while the PC is down.** Evidence: for `src/game` diffs with `pc:probe` exit 94, mq-add prints "no ran-on line found". It should print "PC down, e2e owed". Test idea: a test running the ran-on check with a stubbed probe exit 94 and asserting the message. Done: tests/repo/mq-add-ran-on-quiet.test.ts.
- [x] **kit-usage: ishimi never plants traps against a zoning rokcore.** Evidence: the slime rule needs the foe within 112 px, and a ranged rokcore zones outside it, so ishimi plants 0 traps and the generic AI never uses her kit versus ranged foes. Design question for `src/core/agents/scripted-ai/arcade.ts`: widen the trigger range, or add a trap-at-feet rule when the foe stays out of range. Test idea: a scripted match ishimi vs rokcore asserting trap count above 0 (a kit-usage row), measured dark first. Done dark (knob `ARCADE_AI_SLIME_RANGED_ON`, test `src/core/agents/scripted-ai/arcade-slime.test.ts`); the flag flip needs a balance measure.
