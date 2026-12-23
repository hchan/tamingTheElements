---
status: done
added: 2026-12-23
size: M
priority: medium
sim: no
class: process
---

# Measure HTTP/2 for the e2e server (S5 variant)

Goal: serve e2e over HTTP/2 (TLS, throwaway self-signed cert generated at server start into a gitignored dir) and ship only if per-boot time drops at least 10% and e2e:smoke passes. Lever recorded in ideas/done/e2e-boot-prod-bundle-1223.md.

## Findings (2026-12-23)

Experiment (commit d6813c15a on branch worktree-agent-a8eaa06f4e3e096ab, reverted before shipping): opt-in `TTE_E2E_HTTP2=1` generated a throwaway self-signed cert with openssl into `.scratch/e2e-tls/`, `vite build` unchanged, `vite preview` got `preview.https` from env (Vite then serves HTTP/2), Playwright used `ignoreHTTPSErrors`, the job env was forwarded through `glJobEnv`. The hold front (`tools/ci/e2e-hold-front.ts`) is a plain TCP pipe, so TLS and ALPN pass through it unchanged: a local `curl -sk --http2 https://localhost:<port>/` through the front answered `2 200`. No front bypass was needed.

Browser timings, PC short lane, `tests/e2e/boot-profile.spec.ts`, 3 arena boots each (ms since navigation; PC under load from other jobs, so noisy):

| metric | HTTP/1.1 (job raw-20261223-080316-short-296280) | HTTP/2 (job raw-20261223-081707-short-61068c) |
| --- | --- | --- |
| arena ready (mark.arenaViews) | 2372, 2066, 2428 (median 2372) | 3775, 2694, 2922 (median 2922) |
| canvas | 664, 484, 507 | 699, 240, 495 |
| last sound end | 1684, 1349, 1684 | 2225, 1040, 1810 |
| last map image end | 1526, 1054, 1504 | 1952, 943, 1553 |

e2e ran on: PC (queue job raw-20261223-080316-short-296280, short lane, sha edc52e7 = snapshot of HEAD d6813c1) -> exit 0 (HTTP/1.1)
e2e ran on: PC (queue job raw-20261223-081707-short-61068c, short lane, sha bb0d091 = snapshot of HEAD d6813c1) -> exit 0 (HTTP/2)

Asset fetch end times did not shorten and the arena-ready median is about 23% worse, within the noise of a loaded PC but certainly not the 10% gain needed. Preload under SwiftShader is bound by main-thread image decode and TLS setup on localhost, not by the 6-connection limit.

## Outcome

Verdict: no gain, not shipped. Gain below the 10% bar (measured worse, about +23% median, noisy), so no code or config change landed and e2e:smoke was not run. The lever is closed; remaining boot work is S2 (skip unused packs) and S3 (defer audio) of e2e-30min-cheaper-boot-1221.
