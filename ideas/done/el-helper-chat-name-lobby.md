---
status: done
sim: no
size: S
added: 2026-12-08
---

# Use the el() helper in chat-emote-row, display-name-control, online-lobby-link

Continues ideas/done/el-helper-online-settings.md. Replace raw `document.createElement` plus className/textContent lines with `el(tag, className?, text?)` from `@ui/dom`, keeping ids, types, dataset, roles, aria, htmlFor, maxLength and handlers identical. The bare input and the lobby `holder` div may stay.
