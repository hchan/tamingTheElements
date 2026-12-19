---
status: done
added: 2026-12-18
priority: medium
---

# Docs claims batch 13 (CLAUDE-SETUP, GPU-ART, ROUND-PACING, RELAY-PACKAGE, TESTER-MODE) (1218)

New `tests/repo/docs-claims-batch-13-1218.test.ts` (17 tests) pins cited paths, script names, agent models, the settings deny list, the arcade phase tick constants (70/120/60), relay package version 1.1.0 and PROTOCOL_VERSION 3, and the tester replay `cheats` flag.

Drift found (real value pinned, docs untouched): CLAUDE-SETUP.md names `push-match.mjs` by bare file name, not the `.claude/hooks/` path; the "orderSensitive" cases are marked via one `ORDER_SENSITIVE` set in `src/core/relay/conformance-helpers.ts`, not per-case literals; several agent models are "see file" in the doc (real: code-reviewer opus, docs-reviewer sonnet, wp-implementer sonnet).
