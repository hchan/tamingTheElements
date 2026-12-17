---
status: done
added: 2026-12-17
priority: high
sim: no
size: S
---

# play-local.sh opens no browser by default

Owner 2026-12-17: two art builders ran tools/dev/play-local.sh and it popped visible tabs (localhost:5391, 5392). The script now opens a tab only with `OPEN_BROWSER=1` (owner use); `NO_OPEN` is gone. Guard: tests/repo/play-local-headless.test.ts.
