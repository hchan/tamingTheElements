---
status: done
added: 2026-12-01
---

# Chat emote row keeps focus when disabled

## Problem

setEnabled(false) disables the focused emote button (limit reached after a press), so focus drops to body mid-match.

## Proposed fix

If a row button is document.activeElement when disabling, set root tabIndex -1 and focus the root first.

## Test

dom test: focus a button, setEnabled(false), activeElement is the root, not body. Fails without the change (confirmed).

## Findings

Implemented in src/game/app/chat-emote-row.ts; test in chat-emote-row.dom.test.ts.
