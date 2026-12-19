---
status: idea
added: 2026-12-18
priority: medium
sim: no
---

# Script to run one mutant against named test files

Builders hand-roll the same loop in every mutation-audit slice: apply one `sed` mutant to a source
file, run a few vitest files, restore the file, note killed or survived. It is easy to forget the
restore and leave a mutant behind.

Add a small script, e.g. `tools/dev/mutant.ts` (pnpm script `mutant`):
`pnpm mutant <file> <sed-expr> <vitest-file>...`. It applies the sed expression, errors if the file
did not change, runs `vitest run` on the named files, always restores with `git checkout -- <file>`
(also on failure or Ctrl-C), and prints `KILLED` (tests failed) or `SURVIVED` (tests passed), with
exit 0 for killed and 1 for survived.

Test to add: a tests/repo test running it on a tiny fixture module in a temp git repo: one mutant
that is killed, one that survives, and a check the file is restored in both cases. List the script
in docs/REPO-MAP.md (a test pins it; shared file, one agent at a time).

Acceptance: the script exists, is documented in docs/TESTING.md in one line, and the new test passes.
