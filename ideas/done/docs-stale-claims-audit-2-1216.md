---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Stale claims audit pass 2: CLAUDE-SETUP, SAVE-FORMAT, PERFORMANCE, DEPLOYMENT, BRANCHING, NETCODE

Checked (paths, pnpm scripts, counts, workflow facts, test bounds) against the repo. Path and script-name existence was scripted; the misses were runtime outputs, git refs and example names only.

| Doc | Old | New (verified) |
| --- | --- | --- |
| CLAUDE-SETUP.md | agents table lacked `art-director`, `small-planner` | rows added (`.claude/agents/`) |
| CLAUDE-SETUP.md | skills table lacked `/play-local`, `/progress-of-ideas-getting-done-and-merges`, `/push-to-main-and-deploy-if-green`, `/careful-cleanup-of-4060-files-tte` | rows added (`.claude/skills/`) |
| CLAUDE-SETUP.md | hooks table listed one hook | added `pre-tool-pc-guard.sh`, `reject-bare-sleep-loops.mjs`, `stop-agent-pool.sh` (`.claude/settings.json`) |
| CLAUDE-SETUP.md | netcode-reviewer "once it exists" | `src/core/net` exists; dropped |
| SAVE-FORMAT.md | localStorage mirror "removed in WP 105" | mirror still exists (`mirrorSave`, `idb-save-store.ts`); reworded |
| PERFORMANCE.md | frame-time gate in an "`e2e` job"; "half the frames over 100 ms" | ci.yml has no e2e job (nightly PC e2e); cutoff is 250 ms (`tests/e2e/perf.spec.ts`) |
| DEPLOYMENT.md | cron `30 7 * * *`, 07:30 UTC | `0 14 * * *`, 14:00 UTC (ci.yml) |
| DEPLOYMENT.md | ci:local --fast "seven node-only steps", no test:dom | eight steps incl. `test:dom` (`tools/ci/local-ci.ts` CORE_STEPS) |

Verified unchanged: SAVE_SCHEMA_VERSION 2, IndexedDB `tte` v1, 5 backups, sim-perf bounds (0.5 ms, 2000 ms, 7 runs, 20000 ticks, 4 MB), perf.spec bounds (250 ms, 3.5 MB, 10 s), agent models, add-character user-only.

Not verified: measured figures in PERFORMANCE.md (bundle KB, ms/tick) and historical chunk-size notes; BRANCHING.md and NETCODE.md claims beyond path existence (no wrong ones seen).
