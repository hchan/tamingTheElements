---
status: done
added: 2026-11-26
sim: no (netcode harness; src/core/net only if a real bug) | size: medium | blocked-by: quiet Mac or PC run to separate rig noise from a real stall
---

# Live browser match stalls (found 2026-11-26)

`pnpm online:live-browser` (two headless pages, one Chromium, real relay) now fails: the 300-tick match (6 s nominal) takes about 58 s
(measurement, one run) and ends with "Connection lost. The match ended with no winner", and the two end lines do not mirror.

- Not caused by MP-smooth: the same run on the commit before the smoothing and before the catch-up (6a91bf66^1) took about 100 s and ended the same way (measurement, one run each).
- The scripted `online:live-match` (no browser) passes on the same relay: 20 of 20 batches each way, no gaps, median RTT about 160 ms (measurement).
- The relay MATCH frame sets input delay 4 (80 ms), not the harness default 2.
- Probe fix made here: the probe waited for `#quickLink` to be visible, but the layout fix hides it during play; it now waits for it to be attached.
- Next: find out whether the stall is two pages in one Chromium (timer or rAF throttling for the second context) or the relay; try two separate browsers, and log `session.status` per second.

## Update 2026-11-26 (later)
- With the probe fixed, current main passed 2 of 4 live browser runs (measurement; the failures ended "Connection lost").
- Passing runs took 22 to 32 s for a 6 s match, with receive gaps up to 3 s, and each page sent only about 6 to 8 frames/s (measurements). A full-speed page would send about 17/s (estimate).
- The Mac load average was 51 on 14 cores (measurement) while these ran, so the two software-rendered pages were probably starved. Treat these runs as rig noise until repeated on a quiet machine or the PC.

## Real-renderer jump sampler (2026-11-26)
`online:live-browser` now samples, per animation frame, each character's raw sim x and drawn x (`__TTE__.arena.drawnXs`) and prints snaps over 30 px (estimate) raw against drawn. On the busy Mac each page rendered only about 65 frames in 30 to 90 s, about 1 to 2 fps (measurement), so one frame spans dozens of ticks and the counts are meaningless. Run it on the PC or a quiet machine before trusting it; the simulated version in `src/testing/net/view-jump.test.ts` is the number to use today.

## Findings 2026-11-28 (wp-live-browser-stalls; no live run, local arithmetic only)
- Cause of the slow match (measurement, `FixedStepDriver` replayed at fixed frame times, `src/game/loop/fixed-step-slow-frames.test.ts`): the driver runs at most `MAX_STEPS_PER_FRAME` = 5 ticks per frame and clamps a frame delta to 250 ms. At 100 ms frames it holds 50 ticks/s; at 500 ms frames 10 ticks/s; at 1000 ms frames 5 ticks/s. 300 ticks at 1 fps is 60 s, at 2 fps 30 s. This matches the recorded 58 s run (about 1 fps) and the 22 to 32 s passing runs (about 2 fps; 1 to 2 fps was measured by the jump sampler). So it is rig starvation (SwiftShader rendering two Phaser pages on a loaded Mac, load 51 recorded), not shown to be the relay or per-context throttling.
- Likely why it ends "Connection lost" (inference, not measured): a page at 1 fps sends one packet per frame, so the peer sees receive gaps of 1 to 3 s (matches the recorded gaps), and the relay's no-input timeout forfeits the slow side (`reason 'timeout'` gives CONNECTION_LOST_TEXT). Unmirrored end lines would follow from each side reporting its own view of the forfeit.
- No fix made: raising the step cap online would let a slow machine fast-forward (spiral of death) and is a feel/policy change; change the harness instead.
- Follow-ups: ideas/brainstorm/live-browser-fps-verdict.md, live-browser-run-on-pc.md.
## Findings from code and docs only (2026-11-28, no live runs)
Read: `src/game/loop/fixed-step-driver.ts`, `src/core/net/session.ts`, `src/core/net/pacing.ts`, `src/game/scenes/Arena.ts`, `tools/live-browser-match.ts`, `docs/NETCODE.md`, `docs/ONLINE-CLIENT.md`. All numbers below are arithmetic from constants (estimate) unless tied to a measurement above.
1. **The sim rate is capped by render fps, which explains the slow matches.** `FixedStepDriver.frame` clamps a frame delta to `MAX_FRAME_MS` 250 and runs at most `MAX_STEPS_PER_FRAME` 5 ticks, and drops the remainder. A page that renders 1 to 2 fps (the sampler measurement) therefore simulates at most about 5 to 10 ticks/s, so 300 ticks take 30 to 60 s. That matches the 22 to 58 s runs. The 3 s receive gaps are the same cause: a page sends only when `update` runs, and updates run only from frames. Cause is the starved renderer, not the relay (the scripted run is clean on the same relay).
2. **The "Connection lost" ending is a mismatch of two clocks.** `LockstepSession` counts `timeoutTicks` (250) in `update` calls, and a call that stalls still advances `clock` (session.ts, the `clock - lastProgress` check). A fast page makes up to 50 calls/s, so 250 calls without new remote input is about 5 s of wall time on it; the starved peer can easily go silent for 3 s or more at 1 to 2 fps, and with the 250 ms frame clamp a bad stretch exceeds 5 s. A timeout ends with winner none, reason 2 (ONLINE-CLIENT "Session timeout"), the exact message seen. The slow page then times out or gets PEER_STATUS gone, so the two end lines differ.
3. **Catch-up cannot help here.** `CatchUp` repays only after a stepped update and is bounded by `ONLINE_CATCH_UP_MAX_DEBT` 15; it adds one update per tick, inside the same 5-step frame cap. It never raises the cap, so it explains why the pre-smoothing commit behaved the same.
4. **Hidden-tab pause is unlikely.** The probe uses a separate `newContext` per page (tools/live-browser-match.ts line 64), so neither page should be `document.hidden`; not confirmed without a run.
5. **Input delay 4** (relay MATCH) only changes stall counts (NETCODE: `bad` profile 19 stalls at delay 4, window 8), not the timeout path.
## Ranked next steps
1. Re-run on the PC (GPU, real fps) or a quiet machine with the existing sampler; log per-page fps and `session.status` per second. If fps is at or above 50 the stall is gone and this is rig noise (the Mac load average 51 measurement already points that way).
2. Probe-only: make the rig deterministic by failing early with a clear "page fps under 20" message instead of a 58 s run, and print each page's rendered frames; no game change.
3. Open question for design (needs a test that fails without it): should the session timeout count wall time (or the peer's own tick count) rather than local `update` calls, so a starved but connected peer is not forfeited? Touches `src/core/net/session.ts` (risk area, sim-adjacent, not sim state); decide only after step 1 shows it happens on a healthy machine.
## Client-side cause found by code reading (2026-11-28, no live run: TTE_RELAY_URL unset)
- `FixedStepDriver` caps a frame at 250 ms and 5 ticks (`MAX_FRAME_MS`, `MAX_STEPS_PER_FRAME`). At 1 to 2 fps (the starved pages above) the sim therefore ran at most 5 ticks per frame, about 7 ticks/s against 50 needed (arithmetic), so 300 ticks take 22 to 58 s, and the peer waiting on our inputs past its rollback window stalls (matches the measured numbers). Input delay 4 vs 2 and catch-up (max debt 15) are not the limit.
- Fix (client): online matches use `driverLimits(true)` (1000 ms, 50 ticks per frame) in `src/game/net/online-tuning.ts`, wired in `Arena.ts`; test in `online-tuning.test.ts`.
- Unverified: a live or quiet-machine `online:live-browser` run; whether the render rate itself (1 to 2 fps) is only rig load.

## Client-side finding (2026-11-28, no relay, in-repo harness)
`src/game/app/slow-page-lockstep.test.ts` runs two `LockstepSession`s over the fake pair, each driven by the real `FixedStepDriver` on a virtual clock; page 0 renders every 16 ms, page 1 every N ms.
- Measurement (simulated): page 1 at 1000 ms/frame gives a 300-tick match of about 60 s; at 500 ms/frame about 30 s; 60 fps both about 6 s. No timeout fires, both pages end.
- Cause (client, matches the 58 s run): `MAX_STEPS_PER_FRAME = 5` and `MAX_FRAME_MS = 250` in `src/game/loop/fixed-step-driver.ts` cap a page at 5 ticks per rendered frame, so tick rate is at most 5 x fps. Below 10 fps real time is impossible, and in lockstep the fast page waits for the slow one. The measured 1 to 2 fps of the starved Mac pages (above) gives 5 to 10 ticks/s, i.e. 30 to 60 s. This is rig starvation (software rendering at load 51), not a relay or catch-up bug; hidden-tab throttling is not needed to explain it.
- Not reproduced: "Connection lost". The timeout counts update calls without remote progress (250), and the starved page still calls update at most 5 times per frame, so the fast page does not reach it in this simulation up to 1 fps. Failures in the live run likely come from the relay grace (10 s) with receive gaps up to 3 s, or frames > 1 s apart; untested here.
- Possible fix (not made: changes online feel, needs an owner call): for online, lift the step cap to about 12 (MAX_FRAME_MS / STEP_MS) so a 4 fps page keeps 50 Hz. It cannot help below 4 fps. Better next step: run `online:live-browser` on the PC (quiet machine) and log `session.status` per second.
