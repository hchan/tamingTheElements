---
status: done
added: 2026-12-15
priority: low
---

# Extract installProbe from Arena

Moved the `installProbe` body from `src/game/scenes/Arena.ts` into `installArenaProbe` in `src/game/scenes/arena-probe.ts`. Arena keeps a thin call that builds the context. The `import.meta.env.DEV || MODE === 'test'` guard moved with it, so production builds still strip the probe (checked: `pnpm build`, no `__TTE__`/probe names in dist, `size:check` passes). No behaviour change. Arena.ts went from 488 to 481 lines.
