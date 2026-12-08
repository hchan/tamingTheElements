---
status: done
added: 2026-11-29
---

# Merge queue cheap check runs the relevant tests/repo ratchets

Problem: the merge queue's cheap check (typecheck, depcruise, eslint of changed files) let a new e2e spec (`online-p2-action-bar.spec.ts`) land that broke three `tests/repo` ratchets (e2e-raw-waits, e2e-screenshot-paths, test-tiers) and left `pose-layer.ts` over its size cap. Nothing caught it until the nightly gate.

Fix: `cheapCheckSteps` adds one `vitest run --project repo <files>` of only the ratchet tests relevant to the changed paths (mapping `ratchetTestsFor` in `tools/ci/merge-queue-pure.ts`: tests/e2e -> e2e-raw-waits, e2e-screenshot-paths, test-tiers; src -> file-size; docs/REPO-MAP -> repo-map). A few seconds, no full suite.
