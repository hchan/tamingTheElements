---
status: done
priority: low
added: 2026-12-13
---
# flake-ledger / flake-hunt: torn ledger or summary JSON

Goal: a torn ledger or summary file makes flake-ledger `main` print `flake-ledger: <path> unreadable (...)` and return 2, and makes flake-hunt report the same path on stderr without overwriting the ledger or masking the run's status. Shared `readLedger` helper in tools/ci/flake-ledger.ts. Covers flake-hunt-torn-ledger.
