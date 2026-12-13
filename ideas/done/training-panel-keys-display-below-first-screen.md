---
status: done
added: 2026-12-12
priority: medium
---

# Training panel: keys display ends below 800 px after the drill row

`tests/e2e/training-panel.spec.ts:10` ("Help links to Training, which shows the panel and live keys") fails 3 of 3 on the PC (job raw-20261213-001055-short-8068a0): `keysBox.y + keysBox.height` is 881.9, expected at most 800 at 1280x800 (spec line 38). The panel now has 8 buttons (`drillCycle|Next drill` was added by 1ff089544; the spec's row list is updated in full-e2e-reds-1212 but the layout assertion still fails). Fix the CSS so the keys display fits the first screen again, or deliberately raise the spec bound with a stated reason. Was already red on 188d24d's full e2e as well (run1 of full-e2e-reds-1212 also failed 3 of 3 on the row list first).

Also seen once: `victory-still.spec.ts` quarrak KO still, one flaky run from `net::ERR_NETWORK_CHANGED` on the PC (page errors not empty); passed on retry; not recorded.
