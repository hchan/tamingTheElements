---
status: done
added: 2026-12-01
---

# tour-hour-e2e-delete

sim: no | size: small | blocked-by: none

Deleted tests/e2e/tour-hour.spec.ts (long gate, about 10 s, two page loads). src/game/app/tour-hour-card.dom.test.ts covers both stages (Dawn stage 0, Midnight stage 6): hour fact text, non-empty data-hour, and --hourTint set. The spec's box-shadow check is the CSS rule `#tourStage[data-hour] { box-shadow: inset ... var(--hourTint) }` (public/assets/css/tour-select.css), so the --hourTint assertion pins it. Verified the dom test goes red when the Dawn hint text changes (reverted). Removed the spec from tools/ci/e2e-durations.json and tools/ci/test-tiers.json; it was not in e2e-raw-waits.json. Old references in ideas/done reworded so `git grep tour-hour.spec` is empty.
