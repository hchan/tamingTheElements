---
status: done
size: S
added: 2026-11-29
---
# Split the spark pool out of phaser-fx-sink

Move SPARK_POOL and its update listener from src/game/fx/phaser-fx-sink.ts into src/game/fx/spark-pool.ts.

Acceptance: new spark-pool acquire/release/capacity test; existing tests pass.
No src/core change. PC-only browser runs; no laptop gates.
