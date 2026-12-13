# tools-reuse-parse-jsonl

status: done
added: 2026-12-08
sim: no
size: S

Replace the hand-rolled JSONL parse loops in tools/ci/always5-metrics.ts and tools/ci/progress-snapshot.ts with `parseJsonl` from tools/ci/jsonl-read.ts. Same validation, same return types, same torn/blank handling (torn lines are still skipped).
