---
status: done
added: 2026-12-12
priority: low
---

# roster24-shot kindrel and umbrel fail their first attempt, pass on retry

Measured 2026-12-12 in the known-red retire runs (idea known-red-retire-fixed-2026-12): the roster24-shot spec for kindrel failed its first attempt in run 1 and umbrel in run 3, both passed on retry. No known-red record exists for either.

Next: rerun the two specs through the e2e router 3 times each, read the first-attempt failure message from the trace, then either fix the cause (a settle wait on `__TTE__.settled()`) or record them as known-red with the message. Do not add a `waitForTimeout`.

## Outcome (2026-12-13)

Not reproducible. Retries off, PC router: kindrel 9 of 9 (render and both cast tests, 3 repeats each), kindrel exact grep 3 of 3, umbrel exact grep 3 of 3. No first-attempt trace was captured, so no fix and no known-red record. The render test already polls `arena.sheets()` with a 15 s timeout. Likely load during the full-suite retire runs. Reopen with the first-attempt trace if it recurs.
