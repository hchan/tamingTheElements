---
status: done
added: 2026-11-30
---

# Unit test for arena-probe

`src/game/scenes/arena-probe.ts` builds the `__TTE__.arena` test probe but no unit test imports it. Add a dom-project test with a fake `ArenaProbeContext` over a real `createWorld` for the pure parts (characters, setHp, place, setMeter, setRoundsWon, setWeatherCharge, setWeather, grantStatus, step, tick/paused), with a mutation check. The Phaser-backed getters stay e2e territory.
