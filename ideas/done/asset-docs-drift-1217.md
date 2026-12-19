---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Asset docs drift check

Checked `docs/ART-REFERENCES.md` against the repo (the only asset doc besides GPU-ART.md, which another builder fixed). Fixed 3 drifts:
`RAMP_STONE`, `OUTLINE` and `RIM` no longer exist in `pax.py`; the shared `palette.py` and the `contrast-check.py` script it
recommended adding already exist in `tools/assets/rig-gen/`. Pinned by `tests/repo/art-references-doc.test.ts` (also checks every
backticked `tools/`/`public/` path exists). Licence entries: no per-asset licence doc exists besides per-rig `license.txt`; not checked further.

Closed 2026-12-19: shipped in deac17e8b
