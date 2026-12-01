---
status: done
added: 2026-11-30
sim: no
size: small
---

# Art helper scripts that exist only in ~/claudetmp

Agent-memory notes (hero-artist) name `~/claudetmp/c24` and `concepts-new12` cutout workflows and sheets. List scripts that produced committed art but live only outside the repo and move them under `tools/assets/` with the licence pointer. Follow-up of claudetmp-scripts-into-repo.

## Findings (2026-11-30, audit done, nothing to move)

Read-only audit of `~/claudetmp/` (top-level scripts, `plans/`, directory names):

- `~/claudetmp/c24` and `~/claudetmp/concepts-new12` no longer exist (no `c24*`, `*new12*` or `concepts*` entries). The only in-repo
  pointer is the docstring of `tools/assets/roster24-art/make-queues.py`, which names `concepts-new12/gen.py` (source of its
  `H = {...}` hero prompt dict); that file is gone, so the script needs the prompts passed in. Not recoverable from here.
- Scripts that touch `public/assets/img` or `imgWorkArea/*` (`b1-contact.py`, `b2-large.py`, `b3-contact.py`, `sheet-d.py`,
  `paxprev.py`, `prev.py`, `view.py`, `spritestats.py`, `build.py`, `tt119.py`) are contact-sheet or stats viewers (read-only,
  output PNGs in `~/claudetmp`), not producers of committed art. `blockin-old.py` is an older copy of the in-repo
  `tools/assets/hero-sd/blockin.py`; `x.py` is an older copy of `tools/assets/portrait-rig/r24-ko-keys.py`.
- Everything else (patches, `*.orig` files, yaml/go, pgplus material, `nohook-*`/`size-check-*`/`stale-*` temp dirs) is unrelated.
- Committed art scripts in `tools/assets/` name only the `~/claudetmp/venv*` interpreter path (venvs, covered by
  `tools/assets/setup-venvs.sh`), no script path.

Verdict: no art-producing script lives only outside the repo; nothing copied, no docs changed. Skipped for secrets/hosts: none.
