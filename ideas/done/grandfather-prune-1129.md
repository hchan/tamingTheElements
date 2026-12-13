---
status: done
size: S
added: 2026-11-29
---
# Prune size-grandfather entries the splits made obsolete

tools/ci/size-grandfather.json still lists files whose long functions were split (phaser-fx-sink.ts confirmed, idle-aura.ts, cc-view.ts, weather-view.ts and mountTerrainView files to check). For each entry, force max-lines-per-function (120) on that file with eslint; remove the entry when clean. Update the pinned MAX_LONG_FUNCTION_FILES in tests/repo/file-size.test.ts only if needed.

Acceptance: repo tests file-size green; entries removed list in the report. Only this builder edits size-grandfather.json.
