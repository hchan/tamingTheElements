---
status: done
added: 2026-12-01
source: "builder report: first builder:result call needed --exit 0 and the usage text gave no hint"
---

# builder:result usage names the missing flag

When `--exit` (or `--gate`) is missing or invalid, the error names the flag and shows `builder:result --gate gate:fast --exit 3`.
