---
status: done
added: 2026-11-30
---

# Save JSON editor: focus guard and dom repro

Supersedes keyboard-save-invalid-json-flake. Playwright `fill()` focuses the textarea, selects, then inserts; if the first async `readStored` resolves between focus and input it assigns `area.value`, moving the caret to the end, so typed JSON is appended to the stored JSON ("Invalid JSON ... position 148"). Fix: `touched` is also set on `focus`. A dom test resolves a controllable read after focus and before input. The e2e spec (tests/e2e/keyboard.spec.ts 'tab order follows') is UNVERIFIED on the PC; rerun when it returns.
