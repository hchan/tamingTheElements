---
status: done
added: 2026-12-01
source: scout-c4-refill4
---
# pc-priority-red swallows a corrupt owed-reruns ledger

`tools/ci/pc-priority-red.ts` `redSpecs` caught every error from the owed-reruns ledger, so a torn or wrong-schema file read as "nothing owed". Fix: warn with a RED line naming the file; a missing file stays empty. Owner rule: a silent check counts as a red.

Follow-up: `loadKnownRed` (tools/ci/known-red.ts) also returns [] on any error, including a corrupt file; same silent failure.
