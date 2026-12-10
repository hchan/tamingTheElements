---
status: done
priority: low
added: 2026-12-08
---
# e2e-route --workers: reject unsafe integers

Goal: `--workers` rejects values beyond Number.MAX_SAFE_INTEGER and non-plain integer forms (leading zeros).
