---
status: done
added: 2026-12-17
priority: low
---

# ADR status drift check

Every ADR under docs/adr has a valid Status line, "Superseded by" links resolve, and 0002 (50 Hz = TICK_MS 20) and 0003 (sfc32) match the source. Result: no drift found; `tests/repo/adr-status.test.ts` pins it.
