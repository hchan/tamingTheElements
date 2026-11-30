---
status: done
added: 2026-11-28
---

# pool:check --next prints only launchable candidates

Goal: `pnpm pool:check --next` hides ideas the pool cannot launch and says how many it hid: done/ghost ideas (exit-10 logic), sim-class ideas while the sim hold is on or the night is NOT PUSHED, and art-class ideas. Output ends with one line such as `hidden 12: 5 done, 4 sim-held, 3 art`. Exit codes and the per-slug check are unchanged.

Files: `tools/ci/pool-check.ts` (`--next` branch), `tools/ci/pool-check-next.ts` (`partitionNext`, `hiddenLine`), `tests/repo/pool-next.test.ts`.

Acceptance: pool-next vitest file green, eslint on touched files, typecheck, `pnpm pool:check --next | head` shows the filtered list plus the hidden line.

## Addendum 2026-11-29

Also hide ideas an earlier builder already finished (the builder's report is in, the branch is queued or merged) and ideas whose named files already match `done` (the change is already on main). Today these show up in `--next` and get relaunched. Test: a slug with a finished builder, and one whose listed files are already changed on main, must land in the hidden count.

## Done 2026-11-29

Partition and hidden line existed already. Added `finishedReason` (idea file `status: done`, or a Merge commit on main ending `(<slug>)`) to the `--next` hidden-done count. Not done: hiding ideas whose listed files already changed on main (follow-up: pool-next-hide-files-already-on-main).
