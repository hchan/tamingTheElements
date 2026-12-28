---
status: idea
added: 2026-12-28
priority: medium
class: bug
---
# A fight plays and looks the same at any screen frame rate

Some view timers count rendered frames, not time, so they run four times faster on a 240 Hz screen and several times
slower on a slow computer: the hit flash and heavy-hit hold, the hit-stop jitter, the bench "ready" pulse, the menu
portal embers and the online correction blend.

Make each follow elapsed time, with a test per fault that fails without the fix.
