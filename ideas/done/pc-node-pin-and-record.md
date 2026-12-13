---
status: done
size: S
added: 2026-11-29
---
# Pin and record Node on the PC

In tools/ci/pc-job.ts run nvm use from the clone .nvmrc after loading nvm (exit 99 with a clear message if the version is missing); append node and arch to run-summary.txt; buildGateSummary in tools/ci/gate-pure.ts adds node, platform, arch. Tests in tests/repo/pc-job*.test.ts and gate.test.ts.

Acceptance: rendered job script contains nvm use; summary carries node, platform, arch.
No src/core. No laptop gates; PC via the router or pnpm gpu:* only. Source: planner brief S4 (owner 2026-11-29 offload plan).
