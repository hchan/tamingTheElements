---
status: done
priority: low
added: 2026-12-08
---

# Bindings capture: Tab drops focus

Tab during key or pad capture calls `finish(null)`; the re-render rebuilds the row buttons, focus falls to BODY and the router's tab wrap
sends it to the Back link. Fix: `finish(id)` so the rebuilt button is focused before the browser moves on (Tab default stays allowed).
