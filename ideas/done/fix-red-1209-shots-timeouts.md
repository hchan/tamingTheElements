---
status: done
priority: high
added: 2026-12-08
---
# Fix red 1209: two shot specs timed out at 60000 ms in the nightly full e2e

Goal: decide load vs hang for arcade-floor-contrast-shots.spec.ts:75 and headless-fixed-tick-shots.spec.ts:137, fix, prove.

Round 1 (PC, short lane, both specs alone, sha 3d67de9): the air tuning test failed on both attempts at 60000 ms even alone
(5 SwiftShader shots), so it is a too-small default timeout, not only load; the earth variant flaked once on arena-ready under load;
the camera shake test passed alone (file 6.3 m). Fix: the project convention test.setTimeout(180_000) on both.

Round 2 (PC, --repeat-each 2, sha eb42241 = HEAD snapshot): 42 passed, 0 failed.
