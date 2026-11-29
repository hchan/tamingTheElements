---
status: done
added: 2026-11-29
sim: no
size: S
---

# disk-guard-tick.sh logs elapsed time per tier and stops once above the floor

Reported 2026-11-29: `tools/ci/disk-guard-tick.sh` takes more than 300 s on this Mac (not measured here; recorded from the coordinator's report). Log the elapsed seconds of each cleanup tier to the disk-guard log (`~/Library/Logs/dev.tte.disk-guard.log`), and re-check free space after each tier and skip the remaining tiers once free space is above the floor. Test the tier loop with a stubbed free-space function. Related: `disk-guard-log-free-space`, `disk-guard-tick-repoint`.
