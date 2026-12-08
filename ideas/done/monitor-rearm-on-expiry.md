---
status: done
added: 2026-11-30
---

# Re-arm the PC gate notify monitor on expiry

Problem: the Monitor on pc-gate-notify.log expires every 30 min and nothing re-arms it, so state changes go unseen.

Acceptance:
- The coordinator tick checks the monitor is alive and re-arms it when expired.
- The rule in coordinator-loop.md says so.
