---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# The local checks see new files and run the whole-tree scanners

## Goal

A fault in a new file, or one only a whole-tree scanner can see, is red in the local check and not first at a later stage.

## Files

- `tools/ci/builder-lite.ts`
- `tools/ci/changed-files.ts`
- `tools/ci/check-builder.ts`
- `tools/ci/check-pc-scan-tests.ts`
- `tests/repo/spawn-timeout-guard.test.ts`
- `tests/repo/test-timeout-floor.test.ts`
- `tests/repo/no-low-test-timeouts.test.ts`

## Acceptance

Each gap closed has a test that fails before its fix.

## Outcome

- `gate:builder-lite` chose its files from `git diff` only, so a file nobody had `git add`ed was not linted or tested. It now
  includes untracked, non-ignored files and names them before its last line.
- The three guards mapped to any new `tests/repo` file listed tracked files only. They now use `workTreeFiles`
  (`tools/ci/changed-files.ts`). Other guards that call `git ls-files` still skip untracked files, hence the printed note.
- For a tracked new `tests/repo` file, `gate:builder-lite` already ran the spawn-timeout guard.
- `gate:builder-lite` now runs `check:builder`'s guard list too.
- `check:builder` left out the scanners of `src/ui` and `src/game` (`ui-class-css-rule` among them). It now picks them with the
  `check:pc` rule, which also learned relative `../../src/...` paths. `gate.test.ts` and `touched-specs.test.ts` are not added.

Test: `tests/repo/builder-lite.test.ts`.

Unproven: no real `check:builder` run or PC run was made; the guard lists were run directly with vitest.
