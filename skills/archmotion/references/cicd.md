# Profile: CI/CD and event-driven pipeline

Commit to production: build, test, gate, deploy, and the events or approvals along the way.

Start from the bundled example: `node scripts/archmotion.mjs init cicd spec.json` (also in the repo as examples/cicd.json).

## Suggested lanes (top to bottom)

- Source (tone: gray)
- Pipeline (tone: blue)
- Environments (tone: green)
- Feedback (tone: orange)

## Node kinds that fit

git, build, test, registry, deploy, human, cluster, monitor, notify, queue, topic, scheduler

## Patterns that make a good diagram of this kind

- Scenes: "merge to main", "failing test blocks the release", "rollback".
- Show the approval gate and the registry as nodes.
- Use "self" edges (from equal to) for steps that run on one node, like build or test.
- For event-driven flows, put the topic in the middle lane and fan out to consumers.

The linter checks the structural rules of this profile and prints advice as warnings.
