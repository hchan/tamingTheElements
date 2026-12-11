---
status: done
sim: no
size: S
added: 2026-12-08
---

# Use the el() helper in online-chat-setting and settings-online

Both files build DOM with raw `document.createElement` plus separate className/textContent lines. Use `el(tag, className?, text?)` from `src/ui/dom.ts`, keeping ids, types, roles, htmlFor and handlers identical.
