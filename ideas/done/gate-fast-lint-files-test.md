---
status: done
added: 2026-12-02
---

# Pin the fast-gate routing helpers

## Problem

`fastLintFiles`, `repoNeedsFull` and `ideasChanged` in tools/ci/gate-fast.ts decide which checks `gate:fast` runs (which files get linted, whether the whole repo vitest project runs, whether the ideas pin tests run first). No test imports them, so a regression (lint of deleted files, a config change not widening to full lint, a non-src change skipping the repo project) would pass silently.

## Proposed fix

Add tests/repo/gate-fast-lint-files.test.ts exercising the three exported functions directly. No change to gate-fast.ts.

## Test

fastLintFiles: undefined on package.json, eslint.config.js, tsconfig.json or pnpm-lock.yaml; drops .md; drops a missing .ts; keeps an existing .ts. repoNeedsFull: true for any path outside src/. ideasChanged: true only for ideas/ paths. Mutation: drop the `exists` filter and the missing-file case fails.
