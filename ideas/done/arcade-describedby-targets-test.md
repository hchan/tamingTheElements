---
status: done
priority: medium
sim: no
size: S
added: 2026-12-08
---

# Arcade versus aria-describedby targets are untested

DOM test for the Versus pick screen: every `[aria-describedby]` resolves to an element inside the screen (Fight -> #arcadeFightHint, Team and Arena segments -> their hint ids), and #arcadeFightHint differs between team-not-ready and team-ready.
