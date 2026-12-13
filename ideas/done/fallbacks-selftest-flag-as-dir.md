---
status: done
added: 2026-12-13
priority: low
---

# fallbacks-selftest: flag treated as output dir

`tsx tools/ci/fallbacks-selftest.ts --bogus` created a directory named after the flag. Now `parseArgs` rejects args starting with `-` (and more than one path) with a one-line usage and exit 2. Test: tests/repo/fallbacks-selftest-args.test.ts.
