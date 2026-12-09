---
status: done
sim: no
size: S
added: 2026-12-08
---

# Pin online:measure profile names to PROFILES

Add tests/repo/online-measure-profiles-doc.test.ts: the `--profile a|b|c` token in docs/ONLINE-MEASURE.md and in the tools/online-measure.ts header comment must equal `Object.keys(PROFILES)`, and each preset appears in backticks in the doc's "Presets:" sentence.
