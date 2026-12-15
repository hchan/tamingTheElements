---
status: done
added: 2026-12-15
priority: low
---

# Test key bindings getItem throws

Pinned in src/ui/screens/key-bindings.dom.test.ts: with no SaveStore and only localStorage.getItem throwing, readLocal falls back to an empty state, setItem still runs and no not-saved note is shown. Intended behaviour (saving works), so no src change. The earlier assumption that the note shows there was wrong.
