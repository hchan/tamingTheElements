---
status: done
added: 2026-12-11
priority: medium
---

# Nightly submit failed: keep the router tail

When the nightly e2e submit fails (`fail(sha, code, 'submit failed')` in tools/ci/nightly-e2e.ts) the not-run record said only that, with no cause.
Keep the last 20 lines of the router output, passed through `redact()`, in the not-run reason and the submit log.

Done (2026-12-11): `routerTail()` in tools/ci/nightly-e2e.ts keeps the last 20 redacted router lines in the not-run reason and on stderr (submit log). Test in tests/repo/nightly-e2e-cli.test.ts.
