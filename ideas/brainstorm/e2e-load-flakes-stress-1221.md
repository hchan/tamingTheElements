---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Stress the 8 nightly reds of 12ca251 (load flakes)

The full run raw-20261221-140400-full-6e4f73 on 12ca251 had 8 reds (timeouts, one zoom 1.0645 vs 1, one perf 261 vs 250 ms) while builder short runs shared the PC.
A solo rerun of all 7 spec files on b411108 passed 28 of 28 (job raw-20261221-152610-short-fdf065, verdict PUSH OK). They are recorded as open known-red load flakes in tools/ci/known-red.json.

Next: `pnpm e2e:flake` (PC only, 20 repeats) per spec: arcade-defence, arcade-pan, arcade-tag, arcade-trap, arcade, pause-menu, perf. Fails every time = real; some = fix the test wait or app race; never = close the entry.
Also: hold builder short-lane runs while a full run holds the PC (docs/TESTING.md), the likely cause.
