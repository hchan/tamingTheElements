---
status: done
added: 2026-11-30
---

# realQueue.submit throws synchronously without a PC remote

In tools/ci/pc-gate-real.ts, `submit`, `fetch` and `cancel` call `q()` outside an async function, so with no alias they throw a CtlError (code 94) synchronously instead of returning a rejected promise. A caller using `submit(...).catch(...)` without try/await would miss it. Fix: make them async (or wrap in `Promise.resolve().then`). tests/repo/pc-gate-real.test.ts pins today's behaviour (`toThrow`); flip it with the fix.
