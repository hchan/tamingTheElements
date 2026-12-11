---
status: done
sim: no
size: S
added: 2026-12-08
---

# Replay store default max is untested

`createReplayStore` defaults `max` to the private `MAX_REPLAYS = 5`, but its test passes 5 explicitly. Export `MAX_REPLAYS` and make the test use the default and check the kept count against it.
