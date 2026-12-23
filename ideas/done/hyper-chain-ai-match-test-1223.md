---
status: done
added: 2026-12-23
sim: no
size: S
priority: medium
---

# Stepped match test for the AI hyper chain

Parent: [mvc-team-meter-and-dhc](../brainstorm/mvc-team-meter-and-dhc.md).

Add src/core/agents/scripted-ai/arcade-hyper-chain-match.test.ts: a team's super runs, the AI passes the combo gate, the `hyperChain`
knob is forced on with the `vi.spyOn` pattern of arcade-chime-match.test.ts; assert a `superStarted` with `chained` while on and none
while off. Test only: no src/core source, golden, baseline or SIM_VERSION change.

## Outcome

Done: src/core/agents/scripted-ai/arcade-hyper-chain-match.test.ts. Knob on: 2 superStarted, 1 chained; knob off: 1 superStarted, 0 chained.
