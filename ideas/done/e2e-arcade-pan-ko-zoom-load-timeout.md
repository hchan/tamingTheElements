---
status: done
added: 2026-12-14
priority: high
---

# arcade-pan.spec.ts load timeouts (KO zoom and settle)

Three nightly runs were red on three different tests in tests/e2e/arcade-pan.spec.ts, every one a load timeout:
`arcade-pan.spec.ts:126` on e7c5d8e, and `arcade-pan.spec.ts:59` and `arcade-pan.spec.ts:171` on b6284cd.
Commit b44d9c7 raised only the `placeAndSettle` poll to 30 s.

## Findings

- "Arcade: the KO punches the camera in past the pan framing, then eases back to it" still used two 15 s polls and stopped at camZoom 1.0226 instead of 1.0 under load.
- `arcade-pan.spec.ts:59` (the settle poll in `placeAndSettle`, used by "Arcade: far-apart fighters zoom out to the floor and the view stays inside the 1920 world") and `arcade-pan.spec.ts:171` ("the ?ff=arenaDemo,arcade hook mounts the pan camera too") timed out under load.
- A 30 s settle plus two 30 s polls is longer than the 60 s default test timeout.

## Fix

- Both KO polls raised to 30 s.
- `test.describe.configure({ timeout: 180_000 })` added, as tests/e2e/idle-aura.spec.ts does.
- No assertion weakened.

## Progress

- DONE slice: KO polls to 30 s and the 180 s describe timeout in tests/e2e/arcade-pan.spec.ts.
