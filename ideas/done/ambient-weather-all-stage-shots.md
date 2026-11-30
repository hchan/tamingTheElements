---
status: done
added: 2026-11-28
---

# Ambient weather: screenshots for fire, water and air stages

The D1 e2e shot only covers the arcade demo stage (earth), and the ambient tint is faint (0.6 share of the cast tint). Add a spec per stage mid-crossfade (needs a way to pick the demo stage) and check whether `AMBIENT_SHARE` should rise.

Shipped 2026-11-28: ambient-weather.spec.ts has a mid-crossfade shot per stage (Fire, Water, Earth, Air; stage picked via the Versus Arena radio, which steers the seed). Viewed all four: the tint and particles read clearly even at ~50% blend, so AMBIENT_SHARE stays 0.6.
