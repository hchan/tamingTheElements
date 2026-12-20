---
status: done
added: 2026-12-19
priority: medium
size: S
sim: no
---

# In-progress triage, round 3

Goal: move ideas in ideas/in-progress that already shipped on main to ideas/done (idea:move). Ideas touched by the two
unmerged triage branches were left to them. Closed only when the cited test or file exists on main and no OPEN slice or
Owed item remains. Cap 25 closures.

Closed (24): stage-noise-factory-name-flake-1217, mq-rc21-names-failing-test, coord-tick-freeze-first-line,
gate-fast-always-run-ratchets, idea-move-refuse-open-slice, coord-show-drop-merged-rc8-notes, coord-tick-warn-stray-idea-stubs,
architecture-doc-constants-1217, branching-doc-merge-main-pages-drift, builder-no-abandoned-background-waits-1217,
design-docs-flag-status-drift-1217, design-docs-status-drift-round2-1217, doc-anchors-and-code-cites-guards,
doc-constants-pin-1217, doc-env-var-drift-1217, docs-line-cites-guard, known-bugs-itfails-link-1217,
merge-queue-split-headroom, mq-add-test-delete-hint, mq-run-repo-tests-on-merge, nightly-red-responsive-2026-12-17,
pc-gate-tick-print-window-resume, reviewer-agents-drift-1217, root-docs-claims-drift-1217. Evidence for each: every
`tests/`, `tools/`, `docs/` path its text cites exists on main, and it has no OPEN slice or Owed item.
Left for a later round (cap hit): determinism-doc-claims-1217, parity-testing-doc-claims-1217, asset-docs-drift-1217,
claude-rules-skills-drift-1217, weak-tests-*-1217, pool-next-done-twin-one-way, rokcore-reprep-after-rematte,
security-gates-doc-coverage-floors-1217, nightly-not-pushed-2026-12-17. Kept open on purpose: idea-front-matter-lint
(tools/ci/idea-lint.ts does not exist), verify-arcade-local-on-main-1217 and every idea with an OPEN slice or Owed item.
