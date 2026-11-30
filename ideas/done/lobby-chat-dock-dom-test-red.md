---
status: done
added: 2026-11-29
size: S
sim: no
---
# dom test red on main: lobby-chat-dock "sends no chat frame before a match exists"

`pnpm gate:commit` at 151665cda (plus an ideas-only commit) fails test:dom: `src/game/app/lobby-chat-dock.dom.test.ts > lobby chat dock > sends no chat frame before a match exists (pre-match lobby chat is backend-blocked)`, `expected false to be true` (1 failed, 755 passed). Reproduced by `pnpm exec vitest run --project dom`. Not touched by the nightly-reds-recheck diff. Likely related to the recent chat-lobby stub merges; check whether the test or the dock is stale.

Evidence 2026-11-29: `vitest run --project dom lobby-chat-dock` passes 5/5 on main c6a87bb5b.

Evidence 2026-11-29: `vitest run --project dom lobby-chat-dock` passes 5/5 on main c6a87bb5b.
