---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Doc env var drift (2026-12-17)

docs/GPU-ART.md named TTE_GPU_HOST and TTE_GPU_KEY (nothing reads them; the PC comes from TTE_REMOTE or `git config tte.remote`) and showed a hand-written ssh line. docs/ONLINE-PROTOCOL.md cited VITE_SIGNAL_URL (nothing under src/ reads it).
Fix: reword both docs; tests/repo/gpu-art-doc.test.ts and tests/repo/online-protocol-doc-env.test.ts pin env names to code.

Closed 2026-12-19: shipped in afd728b03
