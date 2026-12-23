---
status: in-progress
priority: high
class: e2e-trim
added: 2026-12-23
---
# e2e: fewer page boots in picker-bar, a11y-features, arena-smoke

picker-bar (7 boots, 7 tests), a11y-features (6 boots, 10 tests), arena-smoke (5 boots, 2 tests). Each boot is about 2 s on the PC. Share a page
(beforeAll/afterAll), reset state between tests, keep every assertion. arena-smoke stays untouched if sharing would weaken its cold-boot proof.
