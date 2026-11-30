---
status: planned
added: 2026-11-29
---
# Slow test: tests/repo/gpu-jobs-cli.test.ts

Measured about 85 s together with gpu-ctl-py. Cut the gpu-jobs CLI test under about 15 s by sharing setup and avoiding repeated subprocess spawns, keeping every assertion. The gpu-ctl-py suite is a separate brief.
