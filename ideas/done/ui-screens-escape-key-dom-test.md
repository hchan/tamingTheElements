---
status: done
added: 2026-12-15
priority: low
---

# Escape and Enter dom assertions for pick-input

`src/ui/screens/pick-input.dom.test.ts` covered Escape only on the plain path. Added: Escape still leaves from a focused button, is ignored
in a form field and with Ctrl or Shift held; Enter is not intercepted (not prevented, no handler call), so a focused control keeps native
activation. No screen change. Finding: no screen was found that should handle Escape and does not (not exhaustively audited).
