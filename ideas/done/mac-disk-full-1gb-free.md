---
status: done
added: 2026-11-29
sim: no
size: S
---

# Mac disk at 100% (about 1 GB free) during e2e fetch

2026-11-29 05:30: `df` showed 1.3 GiB free (later about 1 GB); the PC result fetch failed with "No space left on device" (tar into the fetch dir). The PC job also syncs a stale `.scratch/pc-shots` set into each agent's shot dir (ambient-*, cc-*, none-*...), so stale shots mix with new ones (water-none/water-slow appeared from an unrelated job). Check the disk-guard floors and that fetches only bring the requested spec's attachments; stop syncing stale `.scratch/pc-shots`.

Done: `dropStaleShots` (tools/ci/pc-snapshot.ts) keeps `.scratch/pc-shots` out of snapshots and fetch lists; `fetchPlan` (tools/ci/e2e-route-remote.ts) trims traces under 3 GB free and skips the fetch under 300 MB. Test: tests/repo/e2e-route-low-disk.test.ts.
