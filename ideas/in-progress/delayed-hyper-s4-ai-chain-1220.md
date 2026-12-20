---
status: in-progress
added: 2026-12-20
priority: medium
sim: yes
size: small
---
# Delayed hyper S4: AI chain (dark)

Spec: docs/design/delayed-hyper.md D12 and the S4 lines. New `src/core/agents/scripted-ai/arcade-hyper-chain.ts` with a knob
(`ARCADE_AI_HYPER_CHAIN_ON`, off) plus the sim flag `DELAYED_HYPER_ENABLED`; one wire in the arcade.ts pipeline next to counterSwap.
Dark: no SIM_VERSION bump, goldens and agent snapshots unchanged.
