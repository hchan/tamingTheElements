---
status: idea
added: 2026-12-02
---

# package.json scripts must point at existing tool files

## Problem
A package.json script such as `tsx tools/ci/x.ts` breaks at runtime when the file is moved or renamed. Nothing fails earlier.

## Proposed fix
Add tests/repo/package-scripts-tool-files.test.ts. A small pure helper extracts every `tools/` or `scripts/` path from each script command; the test asserts each exists on disk and lists offenders in the message.

## Test
Passes on main. A fake scripts object with a missing path proves the helper flags it.
