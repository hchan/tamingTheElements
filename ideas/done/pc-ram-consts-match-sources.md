---
status: done
priority: low
added: 2026-12-09
---

# PC RAM constants match their sources

PC_SAMPLER_RAM_MB and PC_RAM_FLOOR_MB in tools/ci/e2e-failure-detail.ts are hand copies of thresholds in tools/ci/pc-job.ts and tools/gpu-queue/ctl.py. A repo test reads both sources as text and pins the equality (and sampler < floor).
