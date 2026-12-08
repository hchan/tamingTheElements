---
status: done
added: 2026-11-30
---
# e2e router: exit 94 immediately when the PC is down

Evidence 2026-11-30: with the PC down, `pnpm e2e -- <spec>` printed "PC down (timeout)", then "PC down (unreachable)" after waiting 360 s, and ended `e2e ran on: nowhere -> exit 130` (SIGTERM from the builder's tool timeout) instead of the documented exit 94. Two builders could not tell down from interrupted and each burned about 10 min.

Fix: (1) probe once up front; if down, exit 94 at once with a one-line reason unless TTE_PC_WAIT_SEC is set; (2) on SIGTERM/SIGINT while waiting, print the `e2e ran on:` line, cancel the PC job, exit 94 if the last probe was down else 130; (3) never fall back to the Mac. Do not edit the probe module (another builder owns it).
