# Profile: Infra / cloud flow

Traffic from the edge through load balancing, compute and data, with the control plane, observability and failure paths.

Start from the bundled example: `node scripts/archmotion.mjs init infra spec.json` (also in the repo as examples/infra.json).

## Suggested lanes (top to bottom)

- Users (tone: blue)
- Edge (tone: blue)
- Compute (tone: green)
- Data (tone: orange)
- Observability (tone: gray)

## Node kinds that fit

user, cdn, waf, lb, gateway, cluster, service, worker, db, cache, storage, queue, monitor, scheduler, cloud

## Patterns that make a good diagram of this kind

- Scenes: "steady state", "cache miss", "failover" or "scale out".
- Use "metric" on the busy nodes (req/s, p95) and "status": "warn" or "err" to show degradation.
- Name regions or zones in lane labels, not in node labels.
- Show the control plane (deploy, autoscale) as its own scene instead of mixing it into request flow.

The linter checks the structural rules of this profile and prints advice as warnings.
