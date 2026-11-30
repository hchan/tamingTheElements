---
status: done
added: 2026-11-30
---

# Pad bindings DOM test gaps

Goal: add DOM tests for the thin spots in `src/ui/screens/pad-bindings-section.dom.test.ts`: the deadzone slider's spoken `aria-valuetext`, and an explicit `dispose()` call stopping the poll (not only unmount).

Files: `src/ui/screens/pad-bindings-section.dom.test.ts` (append only).
