---
status: done
priority: low
added: 2026-12-08
---
# browser-slot-count-env-strict

Goal: TTE_BROWSER_SLOTS accepts only digits 1..8 (else 2) via exported browserSlotCount(env), so Infinity/1e9/0x2/1.5 cannot hang or be silently accepted.
