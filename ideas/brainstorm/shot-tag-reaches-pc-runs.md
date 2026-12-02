---
status: idea
added: 2026-12-01
sim: no
size: S
blocked-by: remote-e2e-tests-worktree-head
---

# SHOT_TAG reaches PC e2e runs

Problem: the `SHOT_TAG` env var does not reach e2e runs routed to the PC, so screenshots come back untagged and are renamed by hand.

Evidence: weather-particles builder, 2026-12-01 evening: a PC-routed screenshot run produced untagged files.

Fix: forward `SHOT_TAG` in the router's env forwarding (tools/ci/e2e-route-remote.ts). Blocked until remote-e2e-tests-worktree-head (same file, in flight) merges.

Test: unit test that the remote command built by e2e-route-remote includes `SHOT_TAG` when set and omits it when unset; fails without the change.
