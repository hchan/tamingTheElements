---
status: done
added: 2026-12-01
source: nightly-four-nights-no-pass
---

# Rerun roster24 ouroth wyrm-coil cast shots (11-28 timeout)

The "ouroth wyrm-coil: cast shots, no page errors" test in tests/e2e/roster24-shot.spec.ts hit "Test timeout of 60000ms exceeded" on the 11-28 night (flaky on retry).

Finding: commit 889e3394c (2026-11-29) already added `test.slow()` (180 s) to the cast-shot specs, after that night. Measured on the PC with no source change: 3 of 3 green, about 27-28 s each (`--repeat-each 3`). No edit needed.
