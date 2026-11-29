---
status: brainstorm
added: 2026-11-28
---

# Balance: echo and pax are very strong at 1v1 Hard (ai-level 5)

Found by the re-measure in [balance-2v2-echo-pax-r37.md](../done/balance-2v2-echo-pax-r37.md) (main `e545bf2f9`, Arcade, roster full, scripted vs scripted, 16 seeds from 201 and 301, each race vs the other 23): 1v1 Hard pooled echo 78.4 and pax 84.8 (SE about 1.8 pp), versus 51.0 and 49.1 at 1v1 Normal. Likely the level-5 scripted AI uses these kits far better than its opponents' (as lead against many kits). Check whether it is a real kit gap or an AI-level artefact (compare with the other 22 heroes' 1v1 Hard rates in docs/BALANCE-24-REPORT.md) before any change.

- Size: S (compare against the report) then M (retune, owner-gated for released heroes).

## Findings (2026-11-29, written verdict from recorded data only, no sim run)

Source: the 24-hero table in [docs/BALANCE-24-REPORT.md](../../docs/BALANCE-24-REPORT.md) (main `68570fb3e`, SIM_VERSION 122, Arcade, roster full, 8 seeds from 41, n = 184 games per hero, SE about 3.7 pp; the idea's 16-seed echo 78.4 / pax 84.8 agree with the report's 76.6 / 83.2). Statistics below were computed by me from the report's two 1v1 columns (labelled "calc").

- Measurement (report): at 1v1 Normal (ai-level 3) all 24 heroes sit in 44.6-59.8; at 1v1 Hard (ai-level 5) they sit in 17.1-83.2, with 23 of 24 outside 45-55.
- Calc: spread (population SD across heroes) is 3.5 pp at Normal and 22.4 pp at Hard. Normal's SD equals the sampling noise (SE about 3.7), so the kits are indistinguishable from balanced there; Hard's SD is about 6 times the noise.
- Calc: correlation of the per-hero Normal and Hard win rates is r = 0.17 (24 heroes, effectively none). If Hard outliers were a plain kit gap, the Normal column would show it as a rank order; it does not (hyalia 52.7 -> 17.1, pax 45.1 -> 83.2, echo 53.3 -> 76.6, zephra 50.0 -> 18.8).
- Measurement: Hard stalemates are 6 of 2208 (1v1), so the spread is not draws or timeouts.

Verdict (estimate, from the above, not a controlled test): the out-of-bounds Hard rates are an interaction of AI level and kit, not a flat kit imbalance and not a uniform AI shift. Going from level 3 to 5 keeps the mean at 50 (by construction) but reorders heroes almost at random relative to Normal, so the level-5 scripted AI's decision rules pay off very unevenly by kit: echo, pax, brazgor, wispera, curomo, treenoc gain; hyalia, zephra, quarrak, cyclonius, sindarosa lose. Echo and pax are "strong at Hard" because the Hard AI plays them well, not because their kits are 78-85 % heroes (their Normal rates are 53.3 and 45.1, in bounds). The Hard column is a separate tuning surface (BALANCE-24-REPORT says the same). Retuning hero numbers to pull Hard in would risk the in-bounds Normal rates, which is the surface human players use.

Not answerable from existing data (so this stays in brainstorm): (1) which part of the level-5 AI behaviour causes it, which needs a controlled run (for example level 5 vs level 3 with sides and kits swapped, or one hero as lead against a fixed level-3 opponent); (2) the report has one 8-seed run per cell and no hold-out set, so heroes near the middle are within noise. Next step (S, needs a sim run): that controlled run; if the AI is the cause, the fix is an AI-level change, not a data retune, and `balance-24-report-hard-ai-spread` is the owning idea. No hero numbers should change on this evidence.
