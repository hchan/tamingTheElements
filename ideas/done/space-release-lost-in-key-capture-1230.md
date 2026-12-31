---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# A lost Space release in key capture swallowed the next Space press

## Goal

Switching windows while Space is held during key capture must not cost the next Space press on a button.

## Outcome

The wait for Space's release now also ends on the next new press of Space, so only the release that belongs to the captured
press is cancelled. Test: `src/ui/screens/key-bindings-space-capture.dom.test.ts`.
