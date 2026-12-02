---
status: done
added: 2026-12-01
---

# pc:greens completed column time looks offset

sim: no | size: S

## Problem

The pc:greens `completed` column printed fcc8614 at 16:47 while its gate went green at about 17:47 local (MST), and the footer said newest green age 0.1 h. Unverified: check which timezone or field (start vs completion, UTC vs local) the column formats.

## Proposed fix

Find the formatter in the pc:greens tool, name the field and zone it uses, and print local completion time consistently with the age footer.

## Test

Unit test with a fixed completion timestamp and a non-UTC TZ asserting the printed time and the age agree.

## Finding (2026-12-01)
Column used Node's local zone (Date getters); Node ICU can lag the OS tz by 1 h (see os-local-clock.ts) while the age footer is zone-free. Fixed: localStamp takes osOffsetMin.
