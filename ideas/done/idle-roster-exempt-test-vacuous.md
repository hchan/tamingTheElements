---
status: done
added: 2026-12-13
priority: low
---
# Idle roster exempt test was vacuous

The third test in src/game/platform/idle-look-roster.test.ts looped over the empty ELEMENT_DEFAULT_EXEMPT set, so it could never fail. The check body is now a pure helper (`exemptProblems`) unit-tested with a fake exemption set and fake rows; the real-set test still runs it. No non-empty assertion: an empty set is legitimate today.
