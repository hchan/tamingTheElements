---
status: done
added: 2026-11-30
---

# Unit test for src/game/fx/fx-sink.ts

No test covers the `FxSink` interface. The file is types only (no runtime code), so the test pins the contract: which members are required and which optional, with a recording fake that satisfies the interface and exact-call assertions through it.
