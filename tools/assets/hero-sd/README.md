# hero-sd

Local SDXL tooling for the hero art redo (briefs from `~/claudetmp/plans/hero-art-bible.md`). Pipeline:
`briefs/<hero>.json` -> `blockin.py` (deterministic init / lineart / depth / mask) -> `paint.py candidates` (SDXL base +
ControlNet Union img2img, 3 strengths x 8 seeds) -> pick -> `paint.py refine` (SDXL refiner, low strength) -> `cut.py`
(400 px RGBA portrait) -> `metrics.py` -> `tools/assets/portrait-rig/prep.py`.

- Models: `models.lock.json` pins repo, git revision and licence (Open RAIL++-M, Apache-2.0, MIT only; never SDXL-Turbo, FLUX or
  community checkpoints). Weights live in `$HF_HOME` (default `~/claudetmp/hero-sd/hf`), never in the repo. `tests/repo/hero-sd.test.ts`
  enforces the allow-list.
- Python: a venv with torch (MPS), diffusers, transformers, accelerate, safetensors, Pillow, numpy (`~/claudetmp/sd/.venv`);
  `blockin.py`, `cut.py` and `metrics.py` need only numpy + Pillow. Run with `python -I`.
- Smoke venv (numpy + Pillow only, no torch): `python3 -m venv ~/claudetmp/venvs/hero-sd && ~/claudetmp/venvs/hero-sd/bin/pip install -r tools/assets/hero-sd/requirements.txt`.
  It outlives worktrees; `HERO_SD_VENV` overrides the path. `sh tools/assets/hero-sd/smoke.sh` runs cut, metrics and gaps on a
  synthetic image in `.scratch/hero-sd-smoke/` (`python -I`), and `blockin.py` twice with a sha256 comparison once that script exists.
- Heavy runs: 23:00-07:00 on AC power (`run-night.sh`). `paint.py candidates <hero> --smoke` is a 7 s, 512 px check for any time.
- Scratch goes to `imgWorkArea/hero-sd/<hero>/` (blockin, cand, refined); only the chosen master plus its `gen.json`
  (models, revisions, prompt, seed, strength, scales, scheduler, versions) are committed. SD output is not bit-reproducible across
  torch / macOS versions, so the master is the record.
- Inpainting (`sdxl-inpaint`) is downloaded and pinned but has no script yet; add `paint.py inpaint` when a pilot pick needs a fix.
