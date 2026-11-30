---
status: done
added: 2026-11-28
---

# Hero panel Details: open state clips the stat hint line

Found in the MENU-B screenshots (`tests/e2e/hero-details-shot.spec.ts`, 1280x720, Versus, Fiara selected).
When Details is opened, the second line of `.heroStatHint` ("Life or Speed.") looks cut in half at the top of the
summary's focus ring (ring starts about y=366, hint line about y=362). Closed state is fine. Check whether the panel
has a fixed height or overflow clip, or whether the opened content shifts the hint; give the hint room (or the panel
`overflow: visible`) and re-shoot. Also: the 3px ring with 2px offset reaches past the panel padding on both sides
(x 720..981 in a panel 713..987); consider `outline-offset: -2px` or a smaller offset.
Owed: P2 entry for `tests/e2e/hero-details-shot.spec.ts` in `tools/ci/test-tiers.json` (shared; not edited here).

Shipped: 2026-11-28 (hero-details-fix): .heroStatHint gets margin-bottom 0.5em and line-height 1.35; Details focus ring offset -3px; P2 entry added. Re-shot on the PC: hint fully visible, ring inside panel (.scratch/hero-details-fix/details-open-page.png).
