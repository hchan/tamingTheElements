---
status: done
priority: medium
added: 2026-12-10
---

# Ember Moth trap art screenshot spec

Slice of summon-temporary-minions. One test in tests/e2e/trap-art.spec.ts (long gate, P2, about 18 s: visual) opens `${START}&ff=arenaDemo,arcade,summons&hero=fiara&seed=7`, lays a trap, asserts `arena.traps()[0].kind` is 5 (Ember Moth) while arming and armed, saves moth-arming.png and moth-armed.png to the output dir, and expects no page errors. Screenshot checked: a small glowing moth is drawn on the ground. No sim or src change.
