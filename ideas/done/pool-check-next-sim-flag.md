---
status: done
added: 2026-11-30
sim: no
size: S
---

# pool:check --next prints each candidate's sim flag

Problem: `pool:check --next` lists candidates without saying whether they change the sim, so sim ideas such as support-partner-cleanse were claimed and then released (the single sim slot is held or the night is NOT PUSHED).

Change: print `sim=yes|no|unknown` per candidate, read from the idea's `sim:` front matter line, else inferred from the title or body (src/core, golden, sim data); and skip or mark candidates that need the sim slot while it is held. Acceptance: a test with idea fixtures for each case.
