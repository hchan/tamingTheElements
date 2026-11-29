---
status: brainstorm
added: 2026-11-29
---

# Test online-quick-deps

sim: no | size: small | blocked-by: none

Pin src/game/app/online-quick-deps.ts (61 lines, no test). New src/game/app/online-quick-deps.dom.test.ts: safeStorage() returns undefined when the window.localStorage getter throws (Object.defineProperty), else localStorage; browserDeps().simVersion === SIM_VERSION; after(ms, fn) canceller stops fn (vi.useFakeTimers); storage and nameStorage set; client() constructs without network. Fails without the try/catch. Plan: ~/claudetmp/plans/s-slices-5.md slice 6.
