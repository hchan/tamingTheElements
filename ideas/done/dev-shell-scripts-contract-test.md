---
status: done
added: 2026-11-30
sim: no
size: S
---

# Contract test for dev shell scripts

Goal: a read-only repo test that pins the shell scripts under tools/ so renamed pnpm scripts or moved files do not rot them silently.

Files: tests/repo/dev-shell-scripts.test.ts (new). Scripts checked: tools/dev/play-local.sh, tools/dev/pc-setup.sh, tools/dev/remote-run.sh, tools/sbom/sbom.sh, tools/sim/ai-measure.sh.

Acceptance: each has a shebang and the executable bit, every `pnpm <script>` named in code lines exists in package.json, every `tools/...` path resolves. Known exceptions are allowlisted with a comment (tools/sbom/sbom.sh is not executable). Scripts are not edited.
