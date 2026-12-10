---
status: done
priority: low
added: 2026-12-10
---

# Ideas triage close 13

Triaged four open brainstorm ideas against main using `git log -S` on their flags and `ls ideas/done`. None could be closed: every one still has go-live or retune work behind a default-off flag, so each Remaining section was trimmed to what is truly left and cites what shipped. No src/ code changed.

| Idea | Outcome | Evidence |
| --- | --- | --- |
| dynamic-weather-during-match | trimmed | `WEATHER_EFFECTS_ENABLED` 174c34900; flip, Help, bump left |
| apocalypse-core-sim | trimmed | `APOCALYPSE_ENABLED` de4ade9ae; input, cue, flip left |
| hot-dot-abilities | trimmed | `BLEED_ENABLED`, `STATIC_ENABLED`, `HOT_ENABLED`, `HOT_PARTNER_ENABLED`; bleed and static NO-GO |
| support-bench-heal | trimmed | d056328f6 AI parked off; cue and retune left |
