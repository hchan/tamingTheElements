---
status: done
added: 2026-11-29
sim: no
size: S
---

# Disk-full flake: pool tick checks df before multi-agent launches

At low free disk some tests flake (`gpu-ctl-py`, `pc-probe` returning `why:'disk'`), which turns a full disk into false reds (disk hit 99% on 2026-11-28). Two parts. (1) Make those tests independent of the host disk (inject the df value) so they do not flake. (2) The coordinator pool tick runs `df` before launching and, below 20 GB free, skips multi-agent launches (launch at most one, or none) and states the measured free space once. Constant for the 20 GB floor lives in one module and tests import it. Related: `disk-guard-wrapper-in-repo`.
