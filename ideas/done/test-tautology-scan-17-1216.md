---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Tautology scan 17

Scanned src/core/{net,replay,rules} and src/ui non-dom tests not touched by scans 1-16. Added non-empty guards before loops or `every` checks that passed vacuously: router-titles (3), tour-map, world-tour-map-model, win-quotes (non-ZZ fallback quotes), progression (capturable and capped-XP loops, which `continue` past entries). Proven by emptying the source data per test (ROUTE_NAMES, mapLayout, regions, isCapturable filter, lossQuote): each went red; reverted by checkout. net, replay and rules otherwise clean (fuzz no-throw tests are real).
