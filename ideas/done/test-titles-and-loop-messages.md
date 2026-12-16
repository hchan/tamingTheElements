---
slug: test-titles-and-loop-messages
status: done
priority: low
size: S
added: 2026-12-16
---

# Clear test titles and loop failure messages

Rename vague test titles ('decides', 'maps statuses', 'tiers', 'prompt words', 'every function', 'moves with t') and add the row key as the expect message in table loops, so a red run names the row. Test-only; no assertion changes.

Shipped in commit ca7ea6b57.
