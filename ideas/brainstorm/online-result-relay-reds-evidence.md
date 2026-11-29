---
status: idea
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
