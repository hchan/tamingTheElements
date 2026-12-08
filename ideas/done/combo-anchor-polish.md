---
status: done
added: 2026-11-19
---

# Combo anchor polish

Tune easing, the 40% stuck fade and the pop size of the anchored combo counter after owner playtest. Follow-up to [combo-counter-anchoring](../done/combo-counter-anchoring.md).

## Progress note (2026-11-26)

Done: a counter that stops being stuck brightens back over 160 ms instead of snapping from 40% to full (`stuckMix`/`stuckAlpha`). Going faint stays immediate. Easing tau (35 ms) is left alone: it is pinned to the call-out ease by a parity test. Pop size unchanged. Still open: owner playtest of the rest.


Progress (2026-11-28, ideas hygiene): d8da800e2 shipped the stuck-fade brighten-back. Remains: pop size and easing tuning after owner playtest.

Status: done (2026-11-29). Stuck-fade brighten-back (d8da800e2) and pop size (55fa3637f: peak 0.3, 1 - t^2 settle) both shipped. Easing tau stays pinned to the call-out ease by a parity test; any further tuning needs an owner playtest and would be a new idea.
