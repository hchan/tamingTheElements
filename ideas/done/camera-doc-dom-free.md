---
status: done
priority: high
added: 2026-12-09
---

# arena-camera-doc test imported DOM-typed code

tests/repo/arena-camera-doc.test.ts imported src/game/fx/arena-camera, which tests/repo/no-dom-imports-in-tests.test.ts forbids (red main after the merge). The test now reads the constants from the source text.
