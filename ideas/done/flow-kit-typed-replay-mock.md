---
status: done
added: 2026-12-08
sim: no
size: S
---

# flow-kit-typed-replay-mock

Remove the 'replays as unknown as ReplayStore' cast and its eslint-disable at src/game/app/flow-kit.ts:93; build a mock that satisfies the type, keep the vi.fn handles.

Files: src/game/app/flow-kit.ts
Test: src/game/app/flow*.test.ts, flow-*.dom.test.ts, lint
Acceptance: no eslint-disable or as-unknown-as on that line; lint, typecheck, flow tests pass
