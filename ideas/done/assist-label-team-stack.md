---
status: done
added: 2026-12-10
---

# Mount assistLabel on the team stack

`StackHero` gets an optional `assist` text, drawn as one small chip only when set; `stackRows` in roster-render sets it from `assistLabel(hero)`, so it stays hidden while `ASSIST_ENABLED` is false. Tests in team-stack.dom.test.ts and roster-render.dom.test.ts.
