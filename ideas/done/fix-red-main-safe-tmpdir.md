---
status: done
priority: high
added: 2026-12-08
---

# fix-red-main-safe-tmpdir

Red main: two drift tests (match-end-detail-drift, round-result-ticks-drift) import DOM-free modules not in the no-dom-imports SAFE list; pool-next-unmoved-move.test.ts used os.tmpdir(). Added both modules to SAFE (both have no DOM use) and moved the fixture dir to .scratch.
