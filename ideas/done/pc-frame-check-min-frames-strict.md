---
status: done
priority: low
added: 2026-12-08
---
# pc-frame-check MIN_FRAMES strict parsing

Goal: MIN_FRAMES in tools/dev/pc-frame-check.cjs accepts only /^[1-9]\d*$/ safe integers (empty = default 10, else exit 96).
