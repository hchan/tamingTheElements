---
slug: spawn-timeout-load-flake-scan-2-1216
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Raise more tight child-process test timeouts

Continues spawn-timeout-load-flake-scan-1216. Raised 60_000 to 180_000 on the tsx/pnpm spawn in 15 more tests/repo files (below the 240 s vitest testTimeout): ai-variety-summary, always5-metrics, bake-source-hash-args, e2e-durations-args, e2e-durations-corrupt, e2e-port-argv, fun-noise-cli, gen-frame-trace-args, hazard-dodge-probe-args, hero-finish-preview-args, generator-args, idea-audit, e2e-p0, changed-files, e2e-slowest.

Left: about 19 files with 60_000 tsx/pnpm spawns (coord-state-lease, dropped-test-cases, cpu-slot*, browser-slot, e2e-server, hook-hardening and others), plus git-only 60_000 spawns.
