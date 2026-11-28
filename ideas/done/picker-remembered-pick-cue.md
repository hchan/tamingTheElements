# Picker remembers the last arena and fighters with no cue

status: done
shipped: already on main (qa-r124 new 1): the arena hint says "Kept from last time." while the remembered stage is selected (src/ui/screens/arcade-versus.ts, pinned by arcade-versus-form.dom.test.ts).
added: 2026-11-27
source: qa-r124-findings.md, new 1 (low; owner call)

The Versus picker keeps the last pick in `lastPick` (`src/game/app/arcade-versus.ts`), so a new visit opens with the same arena (Air in 2v2 in the r124 run) and the same heroes. That is useful, but nothing on screen says the choice was remembered.

Decide: is remembering intended? If yes, add a small "Remembered" note or a "Reset to default" control in the picker. If no, reset `lastPick` to `DEFAULT_PICK` on a fresh visit.

Acceptance: the owner's call is recorded here; if the cue is kept, a DOM test pins the note on re-entry (happy-dom test near `arcade-versus.dom.test.ts`).
