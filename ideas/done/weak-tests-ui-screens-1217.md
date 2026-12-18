---
status: done
added: 2026-12-17
priority: low
---

# Weak tests: src/ui/screens (first 12 not in round 5)

Pins measured twice (stable). Each mutation was a one-line production change, reverted.

| Test | Pin | Mutation | Result |
|---|---|---|---|
| ability-lessons.test.ts | line/tip match `^[A-Z]...[.!]$` | dropped final period of one lesson line | fails |
| arcade-versus-describedby.dom.test.ts | 9 described nodes | `if (!describedBy)` in arcade-versus.ts | fails |
| character-details.dom.test.ts | 2 ability boxes (Fiara) | class `characterAbility` renamed | fails |
| garrison.dom.test.ts | 1 opponent | pickOpponents replaced by `[]` | fails |
| hero-info.test.ts | name matches `^[A-Z][a-z]+`, ability count = data | CHARACTER_TEXT name lookup dropped | fails |
| hero-lesson.dom.test.ts | 1 counter lesson | `heroLessonCounter` class renamed | fails |
| hero-panel.dom.test.ts | 3 ability rows; trap name `Brine Leech` | `heroAbility` class renamed; trap name to key | fails |
| menu-showcase.dom.test.ts | 2 images | `img` element swapped for `span` | fails |
| objectives.dom.test.ts | 2 objective lines | `objectiveLine` class renamed | fails |

Left (weak assertion kept on purpose):
- arcade-versus-abilities.dom.test.ts: per-hero chip counts vary with roster data; already `toEqual` against data.
- board-toggle.dom.test.ts: the sub text is set by the test itself (mirrors boardMenuOption), so a pin or mutation proves nothing.
- help-moves.dom.test.ts: per-hero `moves.length > 0` over the whole roster; counts change with content batches.
- hero-info.test.ts: remaining `a.name.length` and Snag count checks (roster-driven).
- hero-panel.dom.test.ts: quirk-list `children.length > 0` loop and `noQuirk.length` (roster-driven).

Files in src/ui/screens still containing weak assertions after the first 12 (alphabetical): hero-panel quirks aside, everything sorted after objectives.dom.test.ts (not touched this round).
