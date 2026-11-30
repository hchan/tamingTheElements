---
status: done
added: 2026-11-30
---

# status-ring spec slow on the PC

'status rings draw, stack and clear' takes 130-290 s on the PC. The cost is the in-test work (about 100 screenshots plus pixel diffs in the page), not arena boot: the test already carries `test.setTimeout(300_000)` and a comment with measured times, and one arena boot is a few seconds. Sharing state would not help (each variant is one test); no change made. See the measured run in the WP report.

Measured 2026-11-30 on the PC (job 20261130-063938-short-4ff03b, load1 8-14 on 12 cores): 2.3 min and 2.8 min (reduced motion); the other two tests 12.9 s and 41.3 s; all pass inside the 300 s budget. Left as is.
