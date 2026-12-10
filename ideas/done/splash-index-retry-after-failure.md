---
status: done
priority: low
added: 2026-12-08
---

# Splash index retries after a failed fetch

loadSplashIndex cached a promise resolving to {} even after a network error or !r.ok, so one brief failure kept every backdrop on the arena fallback for the session. Clear the cache on failure so the next call refetches; success stays cached.
