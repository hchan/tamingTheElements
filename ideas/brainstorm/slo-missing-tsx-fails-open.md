---
status: idea
added: 2026-12-01
sim: no | size: small | blocked-by: none
---

# SLO push stage reports ok when the tsx binary is missing

In the slo-check push stage a missing `tsx` binary makes the probe return undefined, which is reported as "not checked" with status ok.
That fails open: an unrunnable check looks healthy. Follow-up to `slo-fail-closed`.
Fix: report "unknown", which maps to at least warn; add a test with the binary missing.
