---
status: done
added: 2026-11-29
size: S
sim: no
---
# Wire redsAreUnrelated into the nightly push decision

`redsAreUnrelated(changedFiles, redSpecs, readImports)` exists in tools/ci/nightly-red-unrelated.ts (pure, tested). Remaining: in pushLastGreen/cleanPushBlockers, when the newest run is new-red, take `git diff --name-only <lastGreenSha>..<tonight>` as changedFiles, the failed spec files from the status as redSpecs, and a readImports that parses `from '...'` / `import('...')` specifiers with readFileSync; allow pushing the last green sha only when it returns true. Needs a test that the push still refuses on any related or unknown red. Also consider resolving imports transitively (today: one level).

Done 2026-11-29 (stale sweep): shipped in 73585fefd.
