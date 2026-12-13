# void-floor-reuse-rgb-mix

status: done
added: 2026-12-08
sim: no
size: S

void-floor.ts keeps a local copy of the RGB colour mix that status-ring.ts already exports. Import the shared `mix` and pin a band colour in void-floor.test.ts. Output identical.
