---
status: done
added: 2026-11-29
---

sim: no | size: S

# pool-check-next-show-inflight-claims

`pnpm pool:check --next` should print claimed and in-flight slugs beside the candidates (slug, claimed files, claiming agent), so the coordinator can see why a candidate is blocked instead of only `none`. Test in the pool-check tests with a seeded claim file.
