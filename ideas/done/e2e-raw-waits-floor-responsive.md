---
status: done
priority: medium
added: 2026-12-10
---

# Lower the responsive.spec.ts assertion floor after the fullscreen e2e moved down

test-pyramid-responsive-fullscreen-down deleted the fullscreen e2e (2 expects), so the ratchet in tests/repo/e2e-raw-waits.test.ts read 36 < floor 38 and main went red. The floor in tests/repo/fixtures/e2e-raw-waits.json is now 36; the assertions live in src/game/boot/presentation.dom.test.ts.
