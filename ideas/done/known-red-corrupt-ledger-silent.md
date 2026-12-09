---
status: done
added: 2026-12-01
source: follow-up from priority-red-corrupt-ledger-silent builder
---

# loadKnownRed swallows a corrupt known-red.json silently

`loadKnownRed` in `tools/ci/known-red.ts` catches every error (torn JSON, wrong schema) and returns an empty list, so a corrupt ledger makes every recorded red look new, with no message. Keep missing file = empty; a corrupt file emits `RED: <file> is corrupt (...)` through an optional warn callback (default `console.error`), as `redSpecs` in `tools/ci/pc-priority-red.ts` does. Do not edit `tools/ci/known-red.json`.
