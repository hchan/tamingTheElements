---
status: done
added: 2026-12-02
---

# Tiered nightly: evidence coverage and push gating

## Problem

`collect` in tools/ci/nightly-e2e.ts records `e2e-full` evidence with `coverage: 'full'` for every collected run, including a `--tier important` run
(about half the specs). Consumers of evidence.ts and nightly-push treat that as full proof. Decide whether an important-tier green should push
(then say so) or record `coverage: 'partial'` / a new check name. Also `known-red.proposeClose` runs on any green: a tiered green must not close
known-red entries whose spec was not in the tier.

## Test

A tiered collect writes the agreed evidence row and proposes closing only entries whose files were in the tier.
