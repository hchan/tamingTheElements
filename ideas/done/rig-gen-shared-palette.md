---
status: done
added: 2026-11-12
---

# Shared palette and contrast checker for rig generators

Follow-up from docs/ART-REFERENCES.md. Add `tools/assets/rig-gen/palette.py` with a shared `ramp()`, `hue_shift()` and a per-element 5-step ramp, plus a script that reports each sprite's lightest/darkest value against every arena floor (contrast check for the Pax-on-blue-Air-floor problem). See pax-look-fix and art-consistency-batches.

Shipped (already built in e39f95267): tools/assets/rig-gen/palette.py (ramp, hue_shift, element_ramp, outline, luminance) and contrast-check.py (sprite vs arena floor margins, --check N).
