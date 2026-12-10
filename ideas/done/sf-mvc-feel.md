---
status: done
added: 2026-11-12
priority: medium
---

Status: partly built: hit-stop, combo, meter, supers, tag, walk inertia and dash curve shipped (SIM_VERSION 66); open: 2v2 balance pass, air moves, KO slow-mo, super freeze frames.

# Street Fighter / Marvel vs Capcom feel

Ongoing goal: hit stop, screen shake, juggle and combo counters, assists via tag, super cinematics, clear hit and guard feedback, input buffering, tight frame data. Each piece is its own work package; check `docs/FUN-DESIGN.md` for what exists (combo, meter, supers, tag are done).

## Progress

2026-11-14 (SIM_VERSION 66): walk inertia (ramp, brake, turn), the dash curve, the dash-attack cancel and wall slide are done; see docs/BALANCE.md. Open: a 2v2 balance pass (cyclonius high), air or hop moves.

## Follow-up (2026-11-16)

Add: game-feel pass: hit-stop, screen shake, knockback curves, super freeze frames and KO slow-mo. Render-only unless stated; any sim change needs a SIM_VERSION bump and one agent at a time. Size M. GPU-suitable: no. Owner-gated: no.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

**Closed 2026-12-09 (owner: brainstorm list must shrink):** dropped, not needed for the Dec 31 release (release-cut plan, DROP list). Reopen by moving back to ideas/brainstorm/.
