---
status: done
added: 2026-12-13
priority: low
---

# setup-venvs.sh keeps a half-built venv

`tools/assets/setup-venvs.sh` skipped any venv whose `bin/python` existed. When `pip install` failed, the half-built venv stayed and the
next run printed "keep" and succeeded. Fixed: the venv is built in place and `<dir>` is removed on any failure;
the script exits 1. Test: `tests/repo/setup-venvs-partial.test.ts` (fake PYTHON whose pip fails, run twice).
