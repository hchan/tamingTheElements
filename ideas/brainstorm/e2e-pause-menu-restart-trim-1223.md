---
status: idea
added: 2026-12-23
priority: medium
---
# e2e pause-menu Restart test trim

files: tests/e2e/pause-menu.spec.ts
goal: pause-menu.spec.ts (@smoke, 3 tests, 56 s) has Restart at 28 s, twice its siblings. Find the slow wait after Restart (probably a real-time intro or a poll for the new arena) and replace it with tick stepping or one waitFor on the new arena, keeping the smoke tag and every expect.
test: Run the spec through the e2e router before and after (2 runs each), then run `pnpm e2e:smoke` once, and copy the `e2e ran on:` lines.
acceptance: Restart test 40% or more faster, smoke green, no assertion removed.
