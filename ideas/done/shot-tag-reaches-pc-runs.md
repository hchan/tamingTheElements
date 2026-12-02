---
status: done
added: 2026-12-01
sim: no
size: S
---

# SHOT_TAG reaches PC e2e runs

Problem: the `SHOT_TAG` env var does not reach e2e runs routed to the PC, so screenshots come back untagged and are renamed by hand.

Evidence: weather-particles builder, 2026-12-01 evening: a PC-routed screenshot run produced untagged files.

Fix: forward `SHOT_TAG` in the router's env forwarding (tools/ci/e2e-route-remote.ts).

Test: unit test that the remote command built by e2e-route-remote includes `SHOT_TAG` when set and omits it when unset; fails without the change.

Finding (2026-12-02): the router already copies screenshots back, but only when the caller sets `SHOT_DIR` (spec writes to `.scratch/pc-shots` on the PC, fetched and copied to the local SHOT_DIR; `copyShots` in tools/ci/e2e-route-remote.ts). Playwright `test-results/` itself is not fetched on a green run, so a spec that saves screenshots without `SHOT_DIR` leaves the local dir empty. Not a router bug; the lobby builder's run lacked `SHOT_DIR`.
