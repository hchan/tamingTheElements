---
status: done
added: 2026-12-02
---

# Key capture button aria-label

## Problem

On the key bindings screen, while a key is being captured the button text reads "Press a key..." but its aria-label still names the old key ("<Action>, key: <key>. Activate to change."). Screen reader users hear stale text.

## Proposed fix

In `startCapture` (src/ui/screens/key-bindings.ts) set the button aria-label to "Press the new key for <Action>. Escape cancels." The normal label returns through render() when capture ends. Status text is unchanged.

## Test

In src/ui/screens/key-bindings.dom.test.ts: click a bind button and assert the capture aria-label; press Escape and assert the normal label is back.
