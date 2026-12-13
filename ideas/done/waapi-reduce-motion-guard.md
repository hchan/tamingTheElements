---
status: done
added: 2026-12-12
priority: medium
---

# Repo guard: JS animations honour reduce-motion

Alongside `tests/repo/css-reduced-motion.test.ts` and `tests/repo/reduce-motion-source-guard.test.ts`. Prevents a repeat of [js-animations-honour-saved-reduce-motion](../done/js-animations-honour-saved-reduce-motion.md).

- **Test** (`tests/repo/waapi-reduce-motion-guard.test.ts`, new, copy the structure of `reduce-motion-source-guard.test.ts`): every non-test `src/**/*.ts` that calls `.animate(` or uses `behavior: 'smooth'` mentions `reduceMotion` or `reduced`, or is in an ALLOW map with a reason. Day-one allowlist: `src/game/fx/ko-collapse-particles.ts` (only called from `ko-collapse.ts` after its `if (reduced) return`). Also: each allowlist entry still contains `.animate(`; the scan finds at least 5 files.
- **Acceptance:** passes; removing `reduced` from `ko-collapse.ts` in a scratch edit fails it. No production change. Size S, no sim.
