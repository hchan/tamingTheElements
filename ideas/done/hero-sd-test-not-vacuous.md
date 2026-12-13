---
status: done
added: 2026-12-13
priority: low
---

# hero-sd gen.json test must not be vacuous

`tests/repo/hero-sd.test.ts` "every committed gen.json names only locked models" returned early when `imgWorkArea/hero-sd` was missing, so it
passed while asserting nothing. It is now `it.skipIf(!existsSync(root))`, so the skip shows in the report. The fixture tests below it
(`genProblems inspects its input`, `readGens reads gen.json files from disk`) already prove the helper flags an unlocked model.
