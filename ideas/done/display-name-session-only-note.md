---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Display name: tell the player when the name is not stored

The control ignores `saved` from `saveDisplayName`. When storage throws or is missing, show "Name kept for this visit only." (no aria-invalid; onSaved still called).
