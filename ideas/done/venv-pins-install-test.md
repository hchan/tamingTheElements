---
status: done
added: 2026-11-30
sim: no
size: small
---

# Install-test the non-base art venv pins

`tools/assets/venvs/cut.txt` and `sd.txt` pins (scipy, opencv, rembg, torch, diffusers, ...) are latest-on-2026-11-30 guesses; the old venvs were lost so versions could not be measured. Run `setup-venvs.sh venv-cut` and `sd/.venv`, run the scripts that use them, then freeze real versions (onnxruntime is unpinned).
