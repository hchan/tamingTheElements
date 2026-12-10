---
status: done
priority: low
added: 2026-12-08
---

# key-bindings-save-fail-status

persist() in src/ui/screens/key-bindings.ts ignores load/save failure; status claims success. Return a boolean and append " Not saved: it applies this session only." on false.
