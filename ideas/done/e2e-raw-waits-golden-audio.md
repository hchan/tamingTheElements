---
status: done
size: S
added: 2026-11-30
---

# e2e raw waits: parity golden-paths and arcade-audio

Migrate tests/e2e/parity/golden-paths.spec.ts (5) and arcade-audio.spec.ts (4) (see commit 48f878c0b for the pattern): { message } on unlabelled expect.poll, waitForArena for ARENA_READY, labelled waitFor for other page.waitForFunction (the ratchet counts every waitForFunction), then lower the entries in tests/repo/fixtures/e2e-raw-waits.json to the counts left. Run the specs through the e2e router (PC). Counts in this file come from the fixture; trust the spec over them.
