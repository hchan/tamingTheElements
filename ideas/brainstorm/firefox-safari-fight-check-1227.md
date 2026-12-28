---
status: idea
added: 2026-12-27
priority: medium
size: small
sim: no
---
# Check a fight in Firefox and in Safari's engine

## Goal

Find out whether a player on Firefox or on Safari's engine (WebKit) can load the game, use the menus, play a fight to its
result screen, change a setting and still have it after a reload. Fix faults a player would notice. A clean result is valid.

## Files

- `playwright.config.ts` (read only: the browser tests run Chromium only, so a temporary spec picks the engine itself)
- `tests/e2e/support/wait.ts` (read only)

## Progress
