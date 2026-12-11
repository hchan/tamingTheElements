---
status: done
added: 2026-12-01
---

# Help action bar: screen-reader word for symbol alt keys

## Problem

The Help screen action bar showed a symbol alt key (for example `;`) that screen readers read poorly.

## Proposed fix

Announce the symbol as a word (for example "(semicolon)") in help.ts.

## Test

src/ui/screens/help.dom.test.ts: "announces a symbol alt key on the action bar as a word".
