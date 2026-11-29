---
status: done
added: 2026-11-29
---

# hero-sd: wire the blockin.py determinism check into smoke.sh

sim: no | size: small | blocked-by: hero-sd-s2 merge (blockin.py on main)

`tools/assets/hero-sd/smoke.sh` skips `blockin.py` because it was not on main when written, and is written to FAIL with a message once the file exists until a determinism run is wired in. After hero-sd-s2 lands: run `blockin.py brazgor` twice in the shared venv (`~/claudetmp/venvs/hero-sd`), compare sha256 of the outputs, and check the `.gitignore` hero-sd block ignores the output. Also add `preview.py` to the smoke list. No SDXL, no generation.
