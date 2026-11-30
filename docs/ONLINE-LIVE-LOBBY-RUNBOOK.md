# Live lobby pass: owner runbook (lobby-09 / lobby-join)

Owner-run, after lobby-08 turns the lobby flag ON. Not run by agents or CI.

## Rules

- One live runner at a time; at most 150 client-sent frames/s across all our clients (`GRANT_FRAMES_PER_SEC`, `tools/live-match-constants.ts`).
- The relay address comes from the environment only (`TTE_RELAY_URL`). Never print, paste or commit it; the runner redacts it in its output, and so must your notes.
- Use `--trace` only if needed, and check its output for addresses before sharing it.

## Steps

1. Run from any machine. Export `TTE_RELAY_URL` in the shell (do not put it in a file in the repo).
2. Lobby pass (12 runs of open, list, list, leave, 4 frames each, one at a time): `pnpm online:live-match --lobby`. Pass bar: exit 0 and 12 OK steps.
3. Join variant (one host/guest run, 2 frames; both sockets end in a match, so it does not repeat on them): `pnpm online:live-match --lobby-join`. To make a 12-run pass, run the command 12 times in a row, sequentially, never in parallel. Each run prints `lobby-join: OK (2 frames sent)` and exits 0.
4. `--lobby` and `--lobby-join` are stand-alone: only `--trace` may accompany them.

## Reporting

Record: date, number of runs, OK count, exit codes, and any `FAIL:` line (already redacted). Send raw arrivals, counts and match ids to the backend session, no URLs. Anything red goes to an idea file in `ideas/brainstorm/`.
