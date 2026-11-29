---
status: idea
added: 2026-11-29
sim: no
size: S
---

# pool:check --next: hide ideas gated on soak, owner or verify-only work

Coordinator probes cost turns: `--next` lists ideas that pass `pool:check` but whose body says they wait on a soak period (`e2e-queue-default-flip`), the owner, a PC install (`gpu-job-server`) or only a known-red.json edit after a verify run (`status-ring-draw-stack-timeout`).

Work: in `tools/ci/pool-check-next.ts`, add a `gatedReason` that hides an idea whose body (outside Progress) has a line starting `Blocked by` / `Owner-gated: yes` / `Soak:` or whose last Progress line says "verify only" / "Recommended known-red.json change", and print it as `gated <slug>: <why>` beside the existing `blocked` lines. Add a test in `tests/repo/pool-next.test.ts` with a temp ideas folder.

Files: `tools/ci/pool-check-next.ts`, `tests/repo/pool-next.test.ts`.

Acceptance: `pnpm pool:check --next` prints the gated ideas under `gated`, not `candidate`; tests pass; `gate:fast` green.
