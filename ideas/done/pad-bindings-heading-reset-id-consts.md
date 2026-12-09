---
status: done
sim: no
size: S
added: 2026-12-08
---

# Pad bindings heading and reset id constants

In `src/ui/screens/pad-bindings-section.ts` export `PAD_BINDINGS_HEADING_ID` (used for both `aria-labelledby` and the heading id, which repeat the same literal) and `RESET_PAD_BINDINGS_ID` (the reset button id) next to `PAD_DEADZONE_ID`. The dom test uses `RESET_PAD_BINDINGS_ID` and gains an assertion that the section's `aria-labelledby` equals the heading id constant and that the element exists. DOM output is unchanged.
