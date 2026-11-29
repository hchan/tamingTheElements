---
status: done
added: 2026-11-29
sim: no
---

# Help screen visual defects (1280x720 shot, 2026-11-29)

Source: `pnpm e2e -- tests/e2e/help-shot.spec.ts` (PC, job 20261129-085846-short-696940, passed). The shot is a viewport-only capture, so only the top of the page was reviewed. No Classic/Arcade/ruleset/Capture words are visible there (the `capture` in `help-controls.ts` is the internal GameAction id, not shown text).

Defects seen:

1. The intro line ("How to fight, the keys and the arena...") sits directly under the Help banner with no gap; "Jump to" and the chips follow with the same tight spacing.
2. The Back link is a plain underlined link with little padding inside the banner; it looks unstyled next to the pill chips.
3. The jump chips wrap unevenly: 6, 6, then "About" alone on a third row, with a wider gap between rows 1 and 2 than between the label and row 1.
4. Body and heading text render in a default-looking serif (Times-like) for the list body; check whether the theme font is loaded or intended.
5. The two-column "How to fight" list is misaligned: item 7 (right column top) starts about 4 px higher than item 1, and item 3 wraps mid-column ("needs a moment to recover" is cut by the viewport).
6. Contrast: body text is light grey-lilac on a translucent navy panel over the busy dragon art; readable, but the panel is see-through enough that art shows behind the text.
7. The screenshot spec only captures the viewport; add a fullPage shot or one per opened section so lower sections (Controls, Moves, Key Bindings) get reviewed.

Likely files: the Help stylesheet in `src/ui` and `main.css` (shared file, one agent at a time).

## Progress

2026-11-29: fixed in src/ui/styles/main.css (tail block): intro/jump spacing, pill Back link, flowing centred chips, opaque panel (0.96), theme font on panel lists, aligned lesson columns. Item 4: the theme font is Georgia (var(--default-font)), intended; the panel lists now use it explicitly. Spec takes a fullPage shot (item 7).
