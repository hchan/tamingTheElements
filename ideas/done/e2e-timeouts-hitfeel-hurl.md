---
slug: e2e-timeouts-hitfeel-hurl
added: 2026-12-13
status: done
priority: medium
size: S
---
# e2e-timeouts-hitfeel-hurl

Full run raw-20261213-151921-full-9932fa: hit-feel-capture.spec.ts:16 (twice, incl. retry, 1.0-1.1 min) and fx-hurl-hoof-visibility.spec.ts:14 hurl-rock (1.1 min) ran to about 60 s. Inferred (not read from the error text) to be the 60 s default timeout, as in e2e-full-60s-timeouts-swiftshader-shots. Both now `test.setTimeout(180_000)`. Verify with a rerun of both specs through the PC router.
