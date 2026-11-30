---
status: done
added: 2026-11-28
---

# CC bands render as diamonds, not ellipses

addBand uses a triangle-wave ellipse with 8-12 segments, so the downed ground ring and silenced seal read as diamonds. More segments (cap 40 per hero) or a round-wave LUT would give true ellipses. Also the cc-fx-shot crop clips the silenced glyph at the top; raise the crop by about 40 px.

Shipped 2026-11-28: addBand now uses a round wave (smoothed triangle) and 12-16 segments; cc-fx-shot crop raised 40 px. Cause was the triangle wave itself, not the segment count.
