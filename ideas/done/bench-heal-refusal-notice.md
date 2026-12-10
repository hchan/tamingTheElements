---
status: done
priority: low
added: 2026-12-08
---

# Bench heal refusal notice

Text line when the bench-heal chord is refused (support pool cooling, partner at restCap, no partner). Pure `benchHealNotice` in src/game/hud/bench-heal-notice.ts, read-only view accessors `supportReadyIn` and `benchHealState`, wired in swap-feedback.ts. Slice of [support-bench-heal](../brainstorm/support-bench-heal.md). No sim state change.
