---
status: done
added: 2026-12-30
priority: low
---
# World Tour map: dashed path crossed the dim "(Locked)" labels

Cosmetic, seen at 1024x768. Cause: the whole locked pin group was 40 % opaque, so the dashed path showed through the letters.

## Outcome

Only the locked shape is faded; labels are opaque (locked ones greyer) with a dark outline painted under the letters.
Test: `src/ui/screens/tour-map.dom.test.ts`.
