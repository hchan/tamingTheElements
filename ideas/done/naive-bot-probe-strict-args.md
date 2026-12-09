---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# naive-bot-probe: strict aiLevel and seeds args

`tools/sim/naive-bot-probe.mts` parses aiLevel and seeds with `Number(...)`, so `x` or `9` pass silently.
Use `parseIntArg` (tools/sim/cli-int.mts): aiLevel min 1 max 5 fallback 1, seeds min 1 fallback 32; bad values exit 2.
