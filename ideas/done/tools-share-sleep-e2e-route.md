---
status: done
sim: no
size: S
added: 2026-12-08
---

# tools-share-sleep-e2e-route

tools/ci/e2e-route-remote.ts had two inline setTimeout promise sleeps; use the shared `sleep` from tools/sleep.ts (injection seams kept). Frozen files with copies are left alone.
