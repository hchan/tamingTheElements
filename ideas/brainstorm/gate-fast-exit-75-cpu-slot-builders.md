---
status: idea
added: 2026-11-29
---

# gate:fast exit 75 for builders under load

Builders often see gate:fast exit 75 (cpu-slot busy) when the Mac is loaded. Consider a longer cpu-slot wait for gate:fast, or a documented manual fallback (eslint of changed files, typecheck, depcruise by hand, stated in the report) so builders do not stall or skip checks silently.
