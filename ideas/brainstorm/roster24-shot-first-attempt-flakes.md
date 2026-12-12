---
status: idea
added: 2026-12-12
priority: low
---

# roster24-shot kindrel and umbrel fail their first attempt, pass on retry

Measured 2026-12-12 in the known-red retire runs ([known-red-retire-fixed-2026-12](known-red-retire-fixed-2026-12.md)): the roster24-shot spec for kindrel failed its first attempt in run 1 and umbrel in run 3, both passed on retry. No known-red record exists for either.

Next: rerun the two specs through the e2e router 3 times each, read the first-attempt failure message from the trace, then either fix the cause (a settle wait on `__TTE__.settled()`) or record them as known-red with the message. Do not add a `waitForTimeout`.
