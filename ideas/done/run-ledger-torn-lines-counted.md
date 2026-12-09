---
status: done
added: 2026-12-01
source: scout c4 refill7b
sim: no
size: S
---
# Torn JSONL lines are counted, not silently skipped

run-ledger.ts, evidence.ts and fallback-log.ts skipped torn JSONL lines with no signal, so a damaged ledger read as fewer runs.
Fix: shared `tools/ci/jsonl-read.ts`; each reader counts torn lines, warns once on stderr (file and count) and exposes the count
through `readRunsCounted`, `readEvidenceCounted`, `readFallbacksCounted`. `pc-run-ledger.ts` is fixed on its own branch.
