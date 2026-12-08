---
status: done
size: S
added: 2026-11-30
---
# Nightly push: green commit is on a side branch, not a descendant of origin/main

The 2026-11-29 09:00 push log: "green run at 396f450: not pushed; origin/main is not an ancestor of the tested commit (diverged); 2070 untested commits stayed local". 396f450 is in main but forked before origin/main (30564f3), so a plain fast-forward of it is impossible, yet origin/main is an ancestor of main. Make the push choose the newest green sha that descends origin/main (or fall back to a green PC gate:commit on the main tip, as pc-gate already records), and print which rule applied. Test: fixture history with a side-branch green sha. Files: tools/ci/nightly-push.ts (and its pure helper). No src/core. No laptop gates. Source: coordinator night diagnosis 2026-11-30.
