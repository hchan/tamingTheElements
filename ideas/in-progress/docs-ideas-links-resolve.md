---
status: in-progress
added: 2026-12-02
---

# Docs links to ideas/ files must resolve

## Problem

`idea:move` rewrites `ideas/<folder>/<slug>.md` references in docs when an idea moves. A builder reverted that rewrite as collateral and the repo tests still passed. `tests/repo/docs-idea-paths.test.ts` checks only backticked paths in `docs/**/*.md`; `tests/repo/links.test.ts` matches idea paths by file name only (any folder passes). README.md, CLAUDE.md and `.claude/**/*.md` are not checked strictly, nor are unbackticked references.

## Proposed fix

Add `tests/repo/docs-ideas-links.test.ts`: scan tracked `docs/**/*.md`, README.md, CLAUDE.md and `.claude/**/*.md` for `ideas/(brainstorm|in-progress|done)/<slug>.md` and assert each exists; on failure print file:line and the folder where the slug now lives. Fix any real broken links (link text only).

## Test

The new test itself; prove red by pointing one link at a wrong folder in a scratch copy.
