---
status: idea
class: bug
added: 2026-12-19
priority: high
---
# World Tour result, victory and bonus screens: check for page scroll at desktop sizes

The stage screen was fixed (world-tour-stage-screen-fits-viewport-1220). Probed fine at 1280x720, 1366x768, 1920x1080 and 1900x995: hero select and the versus splash. Not probed: the fight result card, run victory/summary, game over, bonus stage and the Survival, Ladder and Daily cards. Probe each with the same assertion (scrollHeight <= innerHeight, last control bottom <= innerHeight), and fix with the flex-column pattern in `public/assets/css/tour-stage-fit.css`.
