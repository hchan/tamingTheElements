---
status: done
added: 2026-11-28
---

# Fix known typecheck and depcruise reds

What shipped: range-probe.ts hit-bucket increment guards the undefined index (TS2532), and the core-only-via-index depcruise rule exempts only the relay.test.ts drift test.
