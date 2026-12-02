---
status: done
added: 2026-12-02
---

# Online lobby panel wraps cleanly when embedded

## Problem

The online lobby rows did not wrap cleanly when the panel sat in a narrow container.

## Proposed fix

Changed src/ui/styles/online-lobby.css so the rows wrap in a narrow container.

## Test

src/game/app/online-lobby-wrap.dom.test.ts (new).
