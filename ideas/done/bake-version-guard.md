---
status: done
added: 2026-12-02
---

# Guard: baker code change needs a BAKE_VERSION bump

## Problem

`bake-rig --check` skips rigs whose input hashes match bake.lock.json and whose lock version equals BAKE_VERSION. A change to the baker code without bumping BAKE_VERSION lets stale bakes pass silently.

## Proposed fix

Pin a hash of the baker source (bake-rig*.ts, png-lite.ts, sheet-spec.ts) next to BAKE_VERSION in `tools/assets/bake-source.pin.json` (kept outside imgWorkArea). `tools/assets/bake-source-hash.ts --record` rewrites it.

## Test

`tests/repo/bake-source-pin.test.ts` fails when the source hash differs from the pin while BAKE_VERSION is unchanged, telling you to bump BAKE_VERSION, re-bake and record, or record only for changes that cannot alter pixels.
