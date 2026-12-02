---
status: done
added: 2026-12-01
sim: no | size: S
---

# Unknown PC e2e sha is a red exit

Problem: `tools/ci/e2e-route.ts` exits 99 when a PC e2e ran another sha, but a job that recorded no sha ("ran unknown") is still only a warning. That is a detection gap: a silent check must be red.

Shape: first count how often jobs record no sha; make the job always record it (pc-job side); then make unknown a red exit in `e2e-route.ts`.

Test: an unknown sha exits non-zero once the job side always writes it; a recorded matching sha still exits 0.
