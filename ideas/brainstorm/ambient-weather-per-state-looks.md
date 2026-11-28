---
status: idea
added: 2026-11-28
---

# Ambient weather: distinct look per state

weather-d1-crossfade-view maps every ambient state of a stage onto that stage's single cast-weather particle kind and differs only by intensity (`STATE_INTENSITY`). Heat haze vs ash fall, rain vs storm vs fog, dust vs sandstorm, wind vs lightning need their own layers/tints (needs weather-particles.ts, held by weather-particle-art), then a two-instance crossfade (prev out, state in) in `ambient-weather-view.ts`.
