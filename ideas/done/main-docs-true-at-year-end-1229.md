---
status: done
added: 2026-12-29
priority: medium
---

# The four documents a newcomer reads first are true at year end

## Goal

The current stretch ends on 31 December 2026. Someone picking the project up in January starts with `README.md`,
`docs/ARCHITECTURE.md`, `docs/DETERMINISM.md` and `docs/TESTING.md`. Correct statements in them that the code no longer
bears out, and delete text about things that no longer exist. No rewrites, no new sections.

## Files

- `README.md`
- `docs/ARCHITECTURE.md`
- `docs/DETERMINISM.md`
- `docs/TESTING.md`

## Outcome

Checked against the code; false statements corrected in `README.md`, `docs/ARCHITECTURE.md` and `docs/TESTING.md`.
No clearly false statement was found in `docs/DETERMINISM.md`, so it is unchanged.
