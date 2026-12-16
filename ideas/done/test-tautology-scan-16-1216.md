---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Tautology scan 16

Scanned src/game/{app,fx} tests not touched by scans 1-15. Added non-empty or exact-length guards before `every` checks that passed vacuously on empty arrays: boulder-path-fx (2), cc-fx-parts, ko-collapse, quarrak-fx, ko-fallback, ouroth-fx, chat-emote-row (2), survival-run, hero-drill-steps. Proven by mutating each guard to an impossible count: 8 tests went red in the node project, the dom spec checked separately.
