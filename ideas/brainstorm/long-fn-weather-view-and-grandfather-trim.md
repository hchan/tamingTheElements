---
status: idea
size: S
added: 2026-11-30
---

# Split weather-view long function and trim the size grandfather

tools/ci/size-grandfather.json still lists src/game/fx/weather-view.ts and src/ui/tester/panel.ts under longFunctionFiles. panel.ts is already under 120 lines per function (split-tester-panel merged): remove its entry. Split the over-120-line function(s) in weather-view.ts into helpers without behaviour change, remove its entry, then lower MAX_LONG_FUNCTION_FILES in tests/repo/file-size.test.ts to the new list length. Only builder on size-grandfather.json. Tests: file-size, size-check, weather fx tests, dom project for src/game/fx, typecheck, eslint with max-lines-per-function 120.
