---
status: done
added: 2026-12-02
---

# slo:check skips torn middle lines of its JSONL inputs silently

## Problem

tools/ci/slo-check.ts reads runs.jsonl, nightly-history.jsonl and the pc-run ledger with readers that skip every unparsable line. A torn LAST line is normal during an append, but a torn line in the MIDDLE means lost data (the lost row could be a missed red). A missing nightly-history.jsonl also produced no finding (no passing nightly known, treated as zero missed nights). A silent check counts as red.

## Proposed fix

Scan each of the three files: ignore only a torn final line; any unparsable non-final line adds `slo-inputs: <file> line N unreadable` (warn) plus one stderr line. A missing nightly-history.jsonl adds `slo-inputs: nightly-history.jsonl missing (nightly never recorded)`.

## Test

tests/repo/slo-check.test.ts: torn final line gives exit 0 and no finding; torn middle line in runs.jsonl and nightly-history.jsonl gives named warn findings and a stderr line; missing history warns. The torn-middle and missing cases fail on main.
