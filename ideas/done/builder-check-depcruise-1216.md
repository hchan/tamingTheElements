---
status: done
added: 2026-12-16
sim: no
priority: high
---
# Run depcruise in the builder check

planBuilder (tools/ci/check-builder.ts) now adds a `depcruise` step after typecheck when the diff touches a `src/**/*.ts` file. Test: tests/repo/check-builder.test.ts. Docs: TESTING.md, OPTIMISTIC-CI.md.
