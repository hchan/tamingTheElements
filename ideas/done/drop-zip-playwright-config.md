---
status: done
priority: low
added: 2026-12-08
---
# Drop zip Playwright config

Goal: delete the zip Playwright config and its spec; guard test uses the pages config.

Done: deleted playwright.itch.config.ts and tests/e2e-itch; playwright-guard.test.ts drops the config and its bare-run test uses playwright.pages.config.ts; removed the e2e-itch entry from the no-dom-imports skip list. Router files (e2e-route-lanes) belong to drop-zip-router-kind.
