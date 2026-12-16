---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Prune unused exports in tools and testing (pass 10)

Tenth pass. Scanned tools/ci, tools/assets and src/testing for exported names mentioned in no other ts/js/json file of src, tests, tools or e2e (394 candidates). 15 lost the `export` keyword: MeasureOptions, WsConformanceOptions, BakeStagedArgs, KeyOpts, LaunchRow, FixAction, BuilderPlan, QuickResult, PipelineReport, BRANCH_LIST_MAX, PcJobStall, LEASE_LOG, DIED_LOG_LINES, HoldFrontOptions, FULL_LANE_EST_MIN. About 380 candidates remain for later passes.
