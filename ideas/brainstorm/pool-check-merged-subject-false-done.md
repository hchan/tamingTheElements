---
status: brainstorm
---
# pool-check: a merged audit subject marks the whole idea done

`pool:check <slug>` exits 10 ("merged: Merge ... (<slug>)") once any merge subject ends with the idea slug, even when the merge was only the gap audit and slices stay OPEN (seen on archon-terrain-rules after its audit merged). Slice builders had to ignore the exit.

Fix: `finishedReason` should ignore a merged-subject match while the idea has an `OPEN` slice; slice branches should use a `<slug>-<slice>` suffix. Test in tests/repo/pool-next.test.ts.
