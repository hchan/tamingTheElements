---
status: done
added: 2026-11-19
---

# Share the combo and number placement solver

Extract one shared placement helper for damage numbers, call-out pops and the combo counter; combo-anchor.ts currently copies helpers (option A). Follow-up to [combo-counter-anchoring](../done/combo-counter-anchoring.md).

Done 2026-11-27: `fx/defence-callouts` now wraps `hud/avoid-rects` (one copy of overlap, lift, slide, drop); `combo-anchor` already imported it. Helpers kept as thin wrappers so call sites and tests are unchanged.
