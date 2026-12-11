---
status: done
priority: low
added: 2026-12-08
---

# Assist call design, dark slice

First slice of `mvc-assists-and-tag`: FUN-DESIGN 2.31, `src/core/data/arcade-assist.ts` (flag false, 24-row estimate table) and its test. The sim does not import it; no SIM_VERSION bump. Fixed the stale "bit 15 reserved for assist" line (bit 15 is `charge`).
