---
status: idea
added: 2026-12-21
priority: high
size: S
sim: no
class: chore
---

# Skip two-frame rAF waits with no new tick in other e2e specs

arcade-defence.spec.ts spent 0.25-0.5 s per two-rAF frames() wait under SwiftShader, 8 calls in one test; skipping the wait when arena.tick has not changed since the last read measured 2m05s to 1m19s (two runs each, busy PC; branch worktree-agent-ac918b8d6dc4b2e0e). Find the other specs or helpers with the same pattern (git grep requestAnimationFrame tests/e2e), apply the same tick-guarded skip where reads follow no step, keep every assertion. Measure before and after on a quiet PC (after 07:00, two runs each, router only).
