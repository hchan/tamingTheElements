---
status: done
added: 2026-12-08
sim: no
size: S
---
# projectile-view-test-cast-helper

File src/game/views/projectile-view.test.ts only. Premise: `grep -c "as unknown as"` is 7. Replace repeated inline `as unknown as Phaser.Scene` casts with a module-level helper (`fakeScene`), no assertion changes. Test: same test count, green. Acceptance: cast count 3 or less.
