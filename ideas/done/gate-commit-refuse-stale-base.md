---
status: done
added: 2026-11-30
sim: no
size: S
---

# gate:commit refuses a stale base too

Follow-up of [gate-fast-refuse-stale-base](../done/gate-fast-refuse-stale-base.md): `gate:fast` now refuses a base more than 20 first-parent commits behind main (exit 9, opt-out `TTE_GATE_ALLOW_STALE=1`). Call `checkStaleBase(cwd, env, 'gate:commit')` from `main()` in tools/ci/gate.ts for the commit kind (before the router run), with a test of the call site. Held back only to keep clear of the other builder editing gate.ts.
