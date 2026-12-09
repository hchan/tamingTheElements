---
status: done
added: 2026-12-02
---

# Online result spec: arena layout red

## Problem

Two nightly reds in tests/e2e/online-result.spec.ts: "Play again starts a second agreed match" fails `arena starts at the top of the screen (top 39; siblings ... BUTTON#quickMenu.onlineMenuToggle top 57 ...)`, and the chat test fails `arena ends inside the viewport` with again/back buttons around y 52-56. Something above #game in the online page pushes the arena down in a match.

## Proposed fix

Find the sibling that is displayed above #game in `.onlineLive` (see src/ui/styles/main/22-online-live.css) and hide it in a match, or correct the spec if its expectation is wrong.

## Test

`corepack pnpm e2e -- tests/e2e/online-result.spec.ts` via the router (PC).
