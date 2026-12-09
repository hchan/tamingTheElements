---
status: done
sim: no
size: S
added: 2026-12-08
---

# Migrate pause-reasons.spec.ts raw waits to waitFor

Replace the 5 raw `page.waitForFunction` calls with the labelled `waitFor` helper and lower the e2e-raw-waits ratchet.
