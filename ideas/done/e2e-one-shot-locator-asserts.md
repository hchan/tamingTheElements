---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Web-first assertions for one-shot locator reads

Replaced one-shot `innerText`/`count()` reads in tutorial, tour, garrison-hover-shot and replay-input-display specs with auto-retrying `toContainText` / `toBeAttached` on `.nth(N)`. Negative `not.toMatch(BANNED)` reads left alone.
