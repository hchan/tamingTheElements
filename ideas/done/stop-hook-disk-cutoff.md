---
status: done
added: 2026-11-29
sim: no
size: S
---

# Stop hook: stop demanding launches under a hard disk cutoff

stop-agent-pool.sh re-blocks the turn up to 4 times with 'launch 1 builder' while free disk is under 2 GB and no candidate is launchable, which pushes the coordinator toward a launch that risks a disk-full gate failure. Below a cutoff constant (shared with LAUNCH_FLOOR_GB in tools/ci/pool-disk.ts) the hook should say 'disk emergency: free space first' and not block. Test in the hook's existing test. Files: .claude/hooks/stop-agent-pool.sh, tools/ci/pool-disk.ts.
