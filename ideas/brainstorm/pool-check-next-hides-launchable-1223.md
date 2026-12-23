---
status: idea
added: 2026-12-23
sim: no
size: S
priority: high
class: bug
---
# pool:check --next printed none while ideas were launchable

On 2026-12-23 `pool:check --next` listed only in-flight claims and `blocked: blocked 16, gated 1, blocked-by 7`, yet `pool:check <slug>` returned code 0 `launchable` for echo-chime-remeasure-9-800-8-700, rearch-evidence-and-single-pusher, live-browser-rerun-after-driver-limits and assist-yassist-golden-1223. Find which `--next` filter drops them (status, priority, age, or a slug-only claim match) and make `--next` agree with the per-slug verdict; test in `tests/repo/` that fails on old main.
