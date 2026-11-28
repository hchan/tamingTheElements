---
status: done
added: 2026-11-18
sim: no (tools/ci) | size: small | blocked-by: none (decision)
---

# deploy:pages versus PC routing

`e2e:pages` builds `dist-pages` on the PC when routed there, but `deploy:pages` copies the local `dist-pages`. Decide whether deploy should rebuild, or whether the PC result should be ignored for deploy.

What shipped: deploy:pages now always rebuilds dist-pages locally (`localBuildArgs` in tools/ci/deploy-pages.ts) after the routed e2e:pages smoke, so a PC build is never published.
