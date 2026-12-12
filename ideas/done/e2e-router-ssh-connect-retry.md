---
status: done
added: 2026-12-11
sim: no
size: S
priority: high
---

# e2e router retries a transient ssh connect failure

Problem (measured 2026-12-11 about 20:05 local): two builders' `pnpm e2e` runs exited 94 with "ssh: connect to host <addr> port 22: Operation timed out", then "job server lacks raw-e2e; using the direct path", "PC down (timeout)" and "e2e ran on: nowhere -> exit 94", while `pnpm pc:probe --json` at the same time said up with `"tries":2` (first ssh failed, retry worked).

The router's caps check (`queueClient.caps()`) made one ssh call and treated any failure as "lacks raw-e2e".

Fix: retry a transient connect failure (timeout, reset, closed, banner) 3 tries with 0/3/8 s backoff before giving up; a surviving ssh failure is "unreachable", never "lacks raw-e2e". Exit codes unchanged.
