---
status: done
added: 2026-12-08
---

# Share one sleep helper in tools/

live-match.ts, live-browser-match.ts, pc-remote.ts and gate-pc.ts each defined an inline promise delay. They now import `sleep` from `tools/sleep.ts`. `src/testing/net/ws-int/conformance-ws-adapter.ts` keeps its own `realSleep` (src must not import from tools).
