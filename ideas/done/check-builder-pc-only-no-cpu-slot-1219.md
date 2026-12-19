---
status: done
added: 2026-12-19
sim: no
size: S
priority: high
---
# check:builder --pc-only must not take a local cpu slot

2026-12-19 11:30-11:45: `pnpm check:builder --pc-only` is wrapped by `tools/ci/cpu-slot.ts`, so a PC-only run (it only submits to the PC and waits) queued for a local slot behind two long sims and printed `cpu-slot: wait timed out after 1800 s, command NOT run`; the gate never ran and the caller saw success.

Fix: `cpu-slot.ts` passes through when the wrapped argv is `check-builder.ts ... --pc-only` (`isPcOnlyCheckBuilder`).

Diagnosis of the exit code: cpu-slot itself exits 75 on a wait timeout (reproduced with a held slot and a 2 s timeout: rc=75; the 1800 s is the real default wait, the first progress line says `waited 0s` because it is the first of one line per minute). The exit 0 the caller saw came from the caller's side (output filtered or piped), not from cpu-slot; tests now pin the 75 and that the timeout only fires after timeoutMs.
