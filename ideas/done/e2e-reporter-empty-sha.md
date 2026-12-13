---
status: done
added: 2026-12-13
priority: low
---

# e2e-reporter writes an empty sha when git fails

`tools/ci/e2e-reporter.ts` took the run sha from `TTE_JOB_SHA` or `git rev-parse HEAD`; a failing git left it empty and the run markdown carried an empty sha.
Now `resolveSha` returns the literal `unknown` plus one stderr warning. Downstream: `e2e-runs.ts` treats the sha as an opaque key (a `git log` on `unknown` fails and yields no subject; it never equals a PC-green sha), so `unknown` does not match.
