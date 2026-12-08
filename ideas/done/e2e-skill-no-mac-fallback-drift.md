---
status: done
added: 2026-12-01
source: scout c4 refill8b
sim: no
size: S
---

# e2e skill still promises a Mac fallback

`.claude/skills/e2e-test/SKILL.md` and `.claude/agents/wp-implementer.md` say the e2e router may fall back to the Mac for short runs. Since 2026-12-01 every e2e run is PC only (`tools/ci/e2e-route.ts`, CLAUDE.md, docs/TESTING.md): it queues for the PC or exits 94 when the PC is down. Fix both texts and pin it with a tests/repo test.
