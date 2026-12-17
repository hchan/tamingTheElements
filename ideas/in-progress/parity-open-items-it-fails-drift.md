---
status: in-progress
added: 2026-12-17
priority: low
sim: no
size: S
---

# PARITY open items: it.fails drift

PARITY.md "Open items" still said `clear-of-pops-pingpong` and `nightly-tier-ledger-and-push-check` were pinned by `it.fails`; both were fixed (3fbce36c6, 77caa23f5) and the files hold no `it.fails` any more. Reword both bullets as fixed and add a repo test in `tests/repo/parity.test.ts`: every Open-items bullet citing `it.fails` in `<path>` points to a file containing `it.fails(`.
