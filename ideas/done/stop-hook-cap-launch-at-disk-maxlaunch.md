---
status: done
added: 2026-11-29
---

sim: no | size: S

# stop-hook-cap-launch-at-disk-maxlaunch

The Stop hook (.claude/hooks/stop-agent-pool.sh) orders N launches (10 minus the ListAgents count) while `pnpm pool:check --disk` allows only `maxLaunch` when free disk is under the 20 GB floor. Make the hook read the maxLaunch value and order min(missing, maxLaunch), naming the measured GB, so it does not re-block against the disk rule. Test: hook output with a faked low-disk value.
