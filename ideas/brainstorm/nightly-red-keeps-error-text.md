---
status: idea
added: 2026-12-12
priority: medium
sim: no
---

# Nightly red/flaky rows keep a bounded error excerpt

Goal: the 2026-12-12 nightly e2e red `tests/e2e/audio-mute.spec.ts` (failed at :25, `expect(errors).toEqual([])`, flaky-on-retry) could not be fixed because the nightly status did not keep the failure message, so nobody knows which console error fired. Each red/flaky row should keep the first ~600 chars of the Playwright error message (ANSI stripped) of its first failing attempt.
