---
status: done
added: 2026-11-29
---

# Dangling links in ideas/done break gate:fast

`tests/repo/ideas-links.test.ts` fails on three dangling links: two in ideas/done/bench-support-hud-event-mapping.md and one in
ideas/done/nightly-watch-live-sleep-test.md (seen by the fx-hurl-hoof-vis builder, 2026-11-29). Fix the links; the test must pass on main.

## Done (2026-11-29)

No change needed: on current main all relative links in ideas/ resolve (the targets were moved or created since the report). Verified with a copy of the ideas-links.test.ts scan.
