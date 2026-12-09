# Profile: Software end-to-end flow

One user journey through client, gateway, services, data and async work, with the real calls on the wires.

Start from the bundled example: `node scripts/archmotion.mjs init e2e spec.json` (also in the repo as examples/e2e.json).

## Suggested lanes (top to bottom)

- Clients (tone: blue)
- Edge (tone: blue)
- Services (tone: green)
- Data (tone: orange)
- Messaging (tone: purple)

## Node kinds that fit

client, mobile, user, gateway, auth, service, db, cache, search, queue, topic, worker, notify, external

## Patterns that make a good diagram of this kind

- One running example through all scenes: one user, one order, one id.
- Label edges with the real call or protocol: POST /orders, gRPC, SELECT, order.created.
- Scenes: "happy path", "validation or auth failure", "async side effects".
- Use data chips for payloads ("201 Created", "JWT") and replies with back: true.

The linter checks the structural rules of this profile and prints advice as warnings.
