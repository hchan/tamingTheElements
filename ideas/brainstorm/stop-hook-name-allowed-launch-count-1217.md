---
status: idea
added: 2026-12-17
sim: no
size: S
priority: medium
---

# Stop hook counts pending gates and merges and names the load-allowed launch count

Evidence 2026-12-17: the hook demanded 3-4 launches at load1 26 while rules allow at most one, and nothing was claimable. The hook message should print the allowed count from load (28+ zero, 20-28 one, under 20 up to four) and count queued merge rows and pending gates as work in flight. Test: pure function from (load, running, claimable) to message.
