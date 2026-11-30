---
status: done
added: 2026-11-27
---

# Merge: e2e robustness and flake-hunt branches

Finished, unmerged branches (all queued in a chain per the overdue list). None touch src/core, goldens or shared files.

- wt-idea-e2e3 (555f8fb6): bar-groups, hud-labels, slot-tooltip screenshots only when SHOT_DIR is set. Duplicate: no.
- wt-idea-e2e4 (ed12027f): hero-portrait-shot 1920@2 copy only when SHOT_DIR is set. Duplicate: no.
- wt-idea-e2efront (f997117c, 6cad310f): e2e connection-holding TCP front module (tools/ci/e2e-hold-front.ts) plus test; idea to in-progress. Duplicate: no.
- wt-idea-flakehunt (59e43227): records flake-hunt repo-side audit, idea to in-progress. Duplicate: no.

Next step: merge via merge:queue (all four).

Result (2026-11-28): merged wt-idea-e2e3, e2e4, e2efront, flakehunt (ideas conflicts kept both sides).
