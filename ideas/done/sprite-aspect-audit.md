---
status: done
added: 2026-11-29
sim: no
size: S
---

# Audit hero sprite aspect ratios (tooling for hero-silhouette-proportions)

Non-art. tools/assets/sprite-aspect-audit.py (PIL, like tools/assets/ability-sprite-stats.py; check it first and extend it if it already measures bounding boxes): opaque bbox (alpha > 16) width, height and aspect of each released and roster24 Large sheet's first cell; print a table sorted by aspect and flag pairs within 5 percent. Paste the measured table into the Audit bullet of hero-silhouette-proportions.md. No art changes.
Files: the script, hero-silhouette-proportions.md. Acceptance: table covers every hero sheet.

Done 2026-11-29: tools/assets/sprite-aspect-audit.py (new; ability-sprite-stats.py does not measure bboxes). Table and clusters are in the Audit bullet of ideas/brainstorm/hero-silhouette-proportions.md.
