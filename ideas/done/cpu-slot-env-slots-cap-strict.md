---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# cpu-slot TTE_CPU_SLOTS and TTE_CPU_LOAD_CAP parse strictly

`Number(' ')` is 0, so a blank TTE_CPU_SLOTS switched limiting off and a blank TTE_CPU_LOAD_CAP switched the load guard off; '0x10' and '1e1' were accepted. Slots must match /^\d+$/, the cap goes through exported `loadCapOf` (/^\d+(\.\d+)?$/, else 1.5 * cores); explicit '0' still disables.
