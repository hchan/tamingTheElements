---
status: done
added: 2026-11-30
---
# gate:fast fails fast when the PC is down

Observed 2026-11-30: with the PC down (`pc:probe` exit 94), a builder's default `gate:fast` (PC placement) hung instead of failing; rerunning with `--mac` then queued 5+ min behind cpu-slots.

Fix: before the PC placement path (tools/ci/gate-fast.ts calling gate-pc.ts), run a cached `pc:probe` check (tools/ci/gate-pc-down.ts, pure verdict plus injected probe). PC down: exit 94 within seconds with one line, no host/IP. No automatic Mac fallback (owner rule); `--mac` stays an explicit choice.
