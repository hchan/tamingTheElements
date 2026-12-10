---
status: done
added: 2026-12-10
priority: medium
---

# Assist kind label (dark)

First step of showing the assist type per hero on the team select screen. Pure `assistLabel(heroId, enabled, table)` in
`src/game/app/assist-label.ts` returns e.g. "Assist: Anti-air" for the five kinds, and undefined while `ASSIST_ENABLED` is false
or the hero has no row. Nothing mounts it yet; no sim change. Parent: [mvc-assists-and-tag](../brainstorm/mvc-assists-and-tag.md).
