---
status: idea
added: 2026-12-02
sim: no
size: S
---

# Keys hint at Smallest size covers the FIGHT banner

## Problem

At the Smallest display size on a 1280x720 window, the keys hint wraps to 6 lines (about 450x110 px) and covers about a quarter of the arena and the "FIGHT!" banner for 8 s.

## Proposed fix

Hide or shrink the keys hint at the Smallest size, or delay it until the banner ends.

## Test

Extend the keys-hint screenshot tests in tests/e2e/arcade-local.spec.ts (branch worktree-agent-aa13c27ef9d983bb4, unmerged) with a no-overlap check against the banner.
