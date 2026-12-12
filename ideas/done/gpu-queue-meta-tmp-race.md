---
status: done
added: 2026-12-11
sim: no
size: S
priority: high
---

# gpu-queue: unique tmp names for meta.json and pause.json writes

Measured 2026-12-11 ~21:00: PC gate jobs on main 0766750 ended rc 93 twice (raw-20261212-040457-unit-222c83, raw-20261212-040835-unit-fb29d6; logs stop mid `vitest run`). `pc:probe` printed `FileNotFoundError ... meta.json.tmp -> meta.json` for a third job. `write_meta` in tools/gpu-queue/ctl.py used one fixed `meta.json.tmp`; two concurrent writers (runner, watchdog, status/list/log via `reconcile`) raced on `os.replace` and the loser raised. Same for `pause.json.tmp`.

Fix: one `atomic_json` helper with a pid+random tmp name and cleanup on failure. Test: threads writing one job's meta (fails without the fix).
