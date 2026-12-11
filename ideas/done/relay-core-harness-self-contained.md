---
status: done
added: 2026-12-08
---
# relay core-harness.ts must stay self-contained

core-harness.ts (test support, shipped by packages/relay tsconfig since only *.test.ts is excluded) imported ../net/packet, failing tests/repo/relay-package.test.ts. Fix: reuse the self-contained batchFrame from conformance-helpers.ts.
