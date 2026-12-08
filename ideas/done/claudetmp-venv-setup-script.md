---
status: done
added: 2026-11-30
sim: no
size: small
---

# Script to recreate the ~/claudetmp art venvs

`tools/assets/*.py` and `.claude/rules/art-efficiency.md` run `~/claudetmp/venv*/bin/python` (venv, venv-rig, venv-cut, v, sd/.venv, venvs/hero-sd). Add one `tools/assets/setup-venvs.sh` with pinned requirements so a lost `~/claudetmp` is recoverable. Follow-up of claudetmp-scripts-into-repo.
