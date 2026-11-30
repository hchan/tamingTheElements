---
status: done
added: 2026-11-30
---

# pc:gate says "PC up" while pc:probe says down

Observed 2026-11-30 10:03: `pnpm pc:probe` printed "PC down (timeout) [cached]" and `gpu:list` got an SSH reset, while `pnpm pc:gate status` printed "pc-gate: PC up". The gate view trusts a stale state, so tick/supersede would act on an unreachable PC.

Fix: derive up/down from the same probe cache as pc:probe (or print cached age and "down"); `pc:gate tick` is a clean no-op with a one-line reason when down (no cancel/submit, no throw). Test in tests/repo first.
