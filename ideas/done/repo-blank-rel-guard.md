---
status: done
priority: low
added: 2026-12-14
sim: no
size: S
---

# repo-blank-rel-guard

Goal: any target="_blank" in src must be paired with rel noopener (about.ts does it, only its own dom test checks it); pin repo-wide.

Files: tests/repo/blank-target-rel.test.ts

Test: scan src non-test files for '_blank'; require 'noopener' in the same file.

Acceptance: passes on main; sample without noopener flagged.
