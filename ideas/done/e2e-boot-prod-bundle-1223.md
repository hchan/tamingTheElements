---
status: done
added: 2026-12-23
size: M
priority: high
sim: no
class: process
---

# Decide S5: serve a bundled test build to e2e

Goal: decide S5 of e2e-30min-cheaper-boot-1221 (e2e server serves a bundle, not dev-style scripts) by measurement; ship only if per-boot time drops at least 10% and e2e:smoke passes.

## Findings (2026-12-23)

The S5 premise is wrong. `playwright.config.ts` webServer runs `tools/ci/e2e-server.ts`, which runs `vite build --mode test` and then `vite preview` (supervised, behind a TCP hold front). The e2e server is therefore already a bundled, minified test-mode build, not a dev server. The "41 script requests" in the S1 profile are the build's own code-split chunks: `vite build --mode test` on this base emits 103 JS chunks (checked 2026-12-23, `.scratch/e2e-boot-prod-bundle-1223/build.log`), loaded lazily per scene (phaser, sim, core, views, menu screens); the entry `index.html` has 1 script and 3 modulepreloads. A "production bundle" is the same build minus `__TTE__`; it would have the same chunks (vite.config.ts `codeSplitting` groups are shared by all modes). Nothing to switch to, so there is no before/after to measure.

Remaining S5 variant, not tried: HTTP/2 or higher per-host concurrency on the preview server. `vite preview` is HTTP/1.1 with a 6-connection browser limit; the S1 table shows asset queueing (map starts at 655 ms behind fx), so this is the only S5 lever left, but it needs TLS (or an h2c-capable front) in `e2e-server.ts` / `e2e-hold-front.ts`, a larger change than S5 described; S2 (skip unused packs) and S3 (defer audio) shorten the same queue without touching the server.

## Outcome

Verdict: not worth it / not applicable. No code or config change shipped; no e2e run was needed (no variant to compare). Script cost in the S1 table (about 0.27-0.46 s incl. Phaser boot) is chunk fetch of an already bundled build; the cost centres remain Preload (about 0.8-0.9 s) and arena create (about 0.5-0.7 s): S2, S3, S4 of e2e-30min-cheaper-boot-1221.
