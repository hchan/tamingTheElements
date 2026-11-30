---
status: done
added: 2026-11-29
---

# pc-probe tests must not read the host's real free disk

Goal: tests/repo/pc-probe.test.ts passes at any local disk level.

Cause: the probe script runs `df -Pk "$HOME"`; the tests ran it locally, so a nearly full Mac gave `broken/disk` instead of `clone` or the frames stall verdict. Fix: a fake `df` first on PATH (`FAKE_DF_KB`, default 200 GB), plus a test pinning the injected reading. Production probe unchanged.
