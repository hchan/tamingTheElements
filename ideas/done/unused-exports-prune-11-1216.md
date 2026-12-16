---
title: Unused exports prune 11
status: done
added: 2026-12-16
sim: no
priority: low
---

Un-exported 15 constants in tools/ci (gate-pc-down, pc-probe, nightly-install, pc-gate, size-check, pc-snapshot) that no other file or test imports. src/core and src/net: remaining candidates are type-only or constants used in tests by name only; left alone (keyword-only, no sim risk wanted).
