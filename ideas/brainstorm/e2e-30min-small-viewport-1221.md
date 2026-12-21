---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: chore
---

# e2e: small viewport for size-independent specs

SwiftShader renders on the CPU, so cost scales with pixel count. In `tests/e2e/online-result.spec.ts` a 640x360 viewport alone cut 3.7 to 2.8 min. Apply an opt-in small viewport to specs that do not depend on size, starting with the heavy arcade specs and tester-mode. Keep only if green and at least 15% faster.
