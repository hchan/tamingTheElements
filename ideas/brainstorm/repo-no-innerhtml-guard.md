---
status: idea
priority: low
added: 2026-12-14
sim: no
size: S
---

# repo-no-innerhtml-guard

Goal: pin the convention that src/ builds DOM with el()/textContent only; no innerHTML/outerHTML/insertAdjacentHTML/document.write assignments in src (zero today, no test or lint rule guards it).

Files: tests/repo/no-innerhtml.test.ts

Test: new repo test scans git-tracked src/**/*.ts (non-test) for those patterns; includes a self-check that the regex flags a sample line.

Acceptance: passes on main; fails when a sample offending line is fed to the matcher.
