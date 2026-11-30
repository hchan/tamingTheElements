---
status: done
added: 2026-11-28
sim: no | size: S | note: evidence only, for the backend session; no specs edited, no browsers run
---

# online-result.spec.ts nightly reds: evidence (they do not look relay-side)

Source: `tte-gate/nightly-history.jsonl`, `nightly-results.json` (06:00 run of 2026-11-28) and `nightly-fix-status.json` (fix pass 2026-11-28 02:13). No URLs, hosts or addresses recorded.

## Counts per full run (online-result.spec.ts failures / total failures)

| Run start (UTC) | sha | online-result reds | all reds | total tests |
|---|---|---|---|---|
| 2026-11-22 06:00 | bc5e3e39 | 0 | 0 | 487 |
| 2026-11-23 06:00 | 2b96ad13 | 0 | 0 | 501 |
| 2026-11-24 06:00 | 45fc58fa | 1 | 2 | 510 |
| 2026-11-25 .. 2026-11-27 | various | 0 | 3-6 | 524-551 |
| 2026-11-28 06:00 | 31311397 | 8 | 15 | 556 |
| 2026-11-28 18:20 | 8057dd35 | 8 (same titles) | 13 | 558 (8 known-red) |
| 2026-11-29 06:00 | c4cabb08 | pending | pending | pending |

## The 8 failing titles (11-28, both runs)

1. both pages end a short match and the relay records it agreed
2. Play again starts a second agreed match
3. a dropped socket mid-match resumes the same match, with no second game
4. a match with binary relay frames ends agreed on both pages
5. a tab hidden for a few seconds mid-match still ends agreed on both pages
6. Opponent gone after the stall timeout: the remaining page stays ended on the no-winner line
7. chat: lines both ways, unread badge, rate note, counts-only events, and chat on the result screen
8. chat: with relay chat off the dock is hidden and the match still finishes

## Error line (identical for all 8, 06:00 run of 11-28)

```
Error: arena starts at the top of the screen
expect(received).toBeLessThanOrEqual(expected)
Expected: <= 2
Received:    109.90625
```

Stack: `pickAndReady` (online-result.spec.ts:157) called from `startMatch` (:140). Test durations before failing: 2.5-5.9 s each (3.5 s, 2.5 s, 5.4 s, 5.2 s, 4.4 s, 5.9 s, 4.7 s, 3.5 s).

## Reading of the evidence

- Pairing and Ready worked on both pages in every failing test: `pickAndReady` passed the "Opponent found" and `#quickReady` checks, and `#quickMenu` and the canvas were visible, before the failing assertion. The relay is therefore not implicated for these 8.
- The failing assertion is a client layout check: `#game` top is 109.9 px, the spec allows 0-2 px. The 8 tests fail at the same line with the same value, which points at a client CSS or layout change, not at relay timing.
- Layout commits in the window: `ba109630b` / `ec598eade` (online-result-arena-top-offset, hide quick-match intro and chat setting during a live match) merged 2026-11-28 14:32 -0700; `6aacfcc02` (controls row above the finished arena) 15:49. The two red runs used shas from 2026-11-27 22:58 and 2026-11-28 11:18, both before those commits (checked with `merge-base --is-ancestor`: neither contains `ec598eade` or `6aacfcc02`). So the 11-29 06:00 run is the first that can show whether they fixed it.
- The nightly fix pass (11-28 02:13) tried these 8 (tier P0) and ended `claude failed (exit 1); stopping, nothing is recorded` (cause not in the status file).
- Not seen in this data: arrival timings, relay-side result/hash records, frame counts. The only relay-flavoured red is the older one below.

## Possibly relay-side: the 11-24 red

2026-11-24 (sha 45fc58fa): `chat: lines both ways, unread badge, rate note, counts-only events, and chat on the result screen` failed alone (with status-ring.spec.ts). Its error text was overwritten (results file is replaced each run) and is not recoverable. Commit `a049f0ba0` (2026-11-24 02:07, "chat rate-note burst runs in one page task so a slow runner cannot refill a token") targeted the rate-note step and the spec then passed on 11-25 to 11-27, so this one is a runner-speed/rate-limit timing flake, not a proven relay fault.

## Ask for the backend session

Nothing proven yet. If the 11-29 06:00 run still shows `Received: 109.9...` the cause is client-side. If it shows other errors (timeouts on "Opponent found", result not agreed, no RESULT_ACK), those are the relay-side evidence to look at; raw arrivals and match ids would then come from a live run (`tools/live-match.ts`, address from env only).

## Follow-up check (2026-11-28, evidence slice)

- Both layout fixes (`ba109630b` via merge `ec598eade`, and `6aacfcc02`) are ancestors of current main; the DOM test for the hidden quick-match intro (`online-quick-screen.dom.test.ts`) is already in. No further client-side cause found for the `109.9` top offset, so no new code or failing-first test was needed.
- Raw nightly data (`tte-gate/`) is not reachable from this worktree; the table above is the only record. Still open: read the 2026-11-29 06:00 result. Green means closed; a different error on these 8 titles is the relay-side evidence to hand over.
- Backend session: nothing to send now (no arrival counts, match ids or RESULT_ACK gaps exist for these reds).

## Progress (2026-11-29, evidence compile for the backend session)

Source re-read at 2026-11-29 00:26 MST: `tte-gate/nightly-history.jsonl`, `nightly-status.json`, `nightly.log`. No URLs, hosts, addresses or keys recorded.

- Newest collected run: 2026-11-28 18:20 UTC, sha 8057dd35, raw id `raw-20261128-182005-full-81ed2b`, red, exit 1, duration 9,560,655 ms (about 2 h 39 m). Counts: 558 total, 544 passed, 13 failed, 0 flaky, 1 skipped, 8 known-red.
- Of the 13 failures, 8 are `online-result.spec.ts`: the same 8 titles listed above (match agreed, Play again, dropped socket resume, binary frames, hidden tab, opponent gone after stall timeout, chat both ways, chat off). The other 5 are not online: `a11y`, `arcade-tag`, `arena-smoke`, `battle-teardown`, `parity/golden-paths` (9b).
- The 11-29 06:00 UTC run (sha c4cabb08, raw id `raw-20261129-060008-full-ec2585`) is still `pending, submitted, not collected yet`. It is the first run that includes the two layout fixes, so it decides this idea. Re-read `nightly-status.json` once it is collected: online-result reds 0 means closed; the same `Received: 109.9...` means a client layout cause; any other error on these titles is the relay-side evidence.
- Per-test error text is only kept for the 06:00 UTC 11-28 run (`nightly-results.json`, replaced each run); history rows carry only file and title, so the 18:20 run's error lines are not recoverable. `nightly.log` is a summary and contains no `109.9`, no "Opponent found" timeout and no RESULT_ACK line.
- Relay arrivals, match ids and frame counts: none exist for these reds. Every failure stops before any match frames are sent (pairing and Ready passed; the assertion is the client `#game` top offset). Nothing to send to the backend session now. If the 11-29 run shows a non-layout error, ask for a `tools/live-match.ts` pass (address from env, at most 150 client frames/s, one runner) to collect arrivals and match ids.

## Finding (2026-11-29, 06:00 UTC run collected: sha c4cabb08, raw id raw-20261129-060008-full-ec2585)

Source: `nightly-history.jsonl` (collected row) and `nightly-results.json` (now holds this run), read-only. No browser, no relay traffic.

- Run is red (599 total, 589 passed, 9 failed) but all 8 `online-result.spec.ts` tests are `expected` (passed). The two layout fixes cleared the `109.9` top-offset reds. Decision: those reds were client layout only, not relay-side and not the arena-never-ready failure. Closed.
- They did not share the `viewsReady` cause: the same run passes `arena-smoke.spec.ts` (2/2) and every `arcade*.spec.ts` (all `expected`), including arcade starts under the same `viewsReady` gate. So `?ff=arenaDemo,arcade&manual=1` never-ready is not visible in the full-suite arena specs on this sha; it is limited to the manual/fixed-tick path (`headless-fixed-tick-shots`) and the Curomo vs Pax start, and may postdate c4cabb08. `headless-fixed-tick-shots.spec.ts` is not in this run's results.
- New reds in this run, unrelated to online: `responsive.spec.ts` "menu, help, garrison and battle fit the viewport" (Expected 6, Received 7, 8 results) and `weather-d5-help.spec.ts` "Help lists the Sky lesson without banned words" (`.helpSteps li` with text "Sky." not visible). Both look like a Help step added (Sky lesson) without updating the specs' step counts.

Next step: (1) mark this idea done. (2) For arena-views-ready-stays-false, run the one headless reproduction on current main (record `scene.scene.isActive(HUD_SCENE)`, `arcadeHud()`, `rounds()`), since the 06:00 run proves nothing about it. (3) File/assign one S brief for the `responsive` and `weather-d5-help` Help reds (check the Help step count and the "Sky." step text in the specs).
