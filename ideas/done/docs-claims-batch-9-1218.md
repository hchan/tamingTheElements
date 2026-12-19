---
status: done
added: 2026-12-18
priority: medium
---

# Docs claims batch 9: SECURITY-GATES, ART-REFERENCES, BALANCE-24-REPORT, GAME-DESIGN, BRANCHING

Pinned checkable claims (workflow files and cron, CodeQL scope, scanner pin, coverage floors, cited art tools, runner flags,
24-hero table shape, settings and sim constants, LUT values, push-slot and ci.yml references) in
`tests/repo/docs-claims-batch-9-1218.test.ts`. No doc or source edited. One doc value is a rounding: GAME-DESIGN quotes
L20 as 6.72750 while the LUT holds 6.7274999...; the test pins the 5-place rounding.
