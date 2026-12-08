---
status: done
priority: low
added: 2026-12-08
---

# Objectives screen shows "Press C" when the Snag key is unbound

`liveCaptureKey` in src/ui/screens/objectives.ts falls back to C when the Snag binding list is empty. Show the first bound key, or "the Snag key (unbound)" when none.
