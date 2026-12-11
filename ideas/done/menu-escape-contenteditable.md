---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Menu Escape inside contenteditable navigates back

`isTextEntry` in src/ui/keyboard.ts ignores contenteditable elements, so Escape in one still navigates back. Treat isContentEditable or a contenteditable attribute other than 'false' as text entry, with DOM tests.
