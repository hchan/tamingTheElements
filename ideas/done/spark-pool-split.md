---
status: done
size: S
---
# Split the spark pool out of phaser-fx-sink

Move SPARK_POOL and its update listener from src/game/fx/phaser-fx-sink.ts into src/game/fx/spark-pool.ts.

Acceptance: new spark-pool acquire/release/capacity test; existing tests pass.
No src/core change. PC-only browser runs; no laptop gates.
