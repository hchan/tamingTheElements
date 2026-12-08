---
status: done
added: 2026-11-30
sim: no
size: S
---
# pool:check --next hides unlaunchable kinds

`pool:check --next --all` listed candidates the coordinator cannot launch: kind=owner (owner decision), kind=art (art session), kind=relay (live relay or PC), and `[sim]` while the night is NOT PUSHED. The coordinator re-filtered them by hand each tick and the Stop hook kept demanding launches.

Fix: default `--next` (and its launchable verdict) excludes owner/art/relay kinds and sim=yes candidates; `--all` lists everything and the `hidden N:` line counts owner, art and relay separately.
