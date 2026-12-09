# long-fn-hero-panel

status: done
sim: no
size: S
added: 2026-12-08

Split the `show` closure of `heroPanel` (src/ui/screens/hero-panel.ts) into module-level `heroStatsList(stats, rosterLives)` and `heroAbilityList(abilities)` builders. DOM output identical.
