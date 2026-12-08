---
status: done
added: 2026-11-30
---

# tools-ci-not-covered-by-tsc-eslint-in-check-pc

A broken tools/ci file can slip past check:pc's tsc and eslint steps unless a test imports it. Make check:pc typecheck and lint tools/ci explicitly (or add a repo test that imports every tools/ci entry).

Size: S. Non-sim. Filed from followups-1130g.
