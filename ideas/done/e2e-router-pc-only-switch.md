---
status: done
added: 2026-11-29
---

# e2e router: a PC-only switch that refuses the Mac fallback

Owner 2026-11-29: browser runs go on the 4060, not the Mac. tools/ci/e2e-route.ts falls back to the Mac for short runs (<= 150 tests) when the PC is busy, and
nothing lets a caller refuse that; builders were only told in prose.

- Add an opt-in switch (for example `TTE_E2E_PC_ONLY=1`, and a `--pc-only` flag) so a short run waits for the PC or exits with a clear code, and never runs on the Mac.
- Decide the default for builders: set it in the builder brief template and in `check:builder`; keep the coordinator's Mac force (`TTE_ALLOW_MAC_E2E`) separate.
- Test in tests/repo that fails without the change (pure decision function). Document it in docs/TESTING.md "Routing e2e to the PC". Files: tools/ci/e2e-route.ts and its test. No sim files.

Status: done 2026-11-29: `--pc-only` / `TTE_E2E_PC_ONLY=1` in tools/ci/e2e-route.ts + pc-decide.ts (docs/TESTING.md). Open: set it in the builder brief template and check:builder.
