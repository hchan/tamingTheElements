---
status: done
added: 2026-11-30
sim: no
size: small
---

# Nightly push: record the PC gate verdict as a note

The 02:00 push never mentions `pc:gate` status. Add an optional `pcGate` note to the push status (label: mac-only-red, pc-only-red, pc-red-likely, pc-red-older, agree-green, agree-red, no-pc-verdict) read tolerantly from `pc-gate-status.json`. Note only: no change to what gets pushed or blocked (owner-approved direction). Follow-up: nightly-diagnose line, and a possible block after 7 nights of labels.
