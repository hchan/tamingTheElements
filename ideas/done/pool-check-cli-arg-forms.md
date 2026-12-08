---
status: done
added: 2026-12-01
---

# pool:check accepts `--wait` and space-separated `--files`

Findings: wp-implementer step 8 tells builders to run `pool:check <slug> --claim --wait` and builders pass `--files a b c`. `--wait` was already accepted (no-op alias of the default); `--files`/`--shared` took only a comma list, so a space-separated list errored with the usage line and cost turns.

Done: `parseArgs` in tools/ci/pool-check.ts takes `--files`/`--shared` as a comma list or as space-separated values up to the next `--flag`; unknown flags still error. Tests in tests/repo/pool-claim-wait.test.ts.
