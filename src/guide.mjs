// The spec cheat sheet, shared by `archmotion guide`, the MCP server and the skill.
export const SPEC_GUIDE = `archmotion spec (JSON)

{
  "title": "Order platform",            // page title
  "subtitle": "architecture v2.4",      // optional
  "headline": "What the architect decides, check it with the team",  // optional big text for vertical video
  "profile": "e2e",                     // agentic | infra | e2e | cicd | generic
  "theme": "light",                     // light | dark
  "accent": "#3b6cf6",                  // optional brand colour
  "speed": 1300,                        // ms per hop
  "lanes": [                            // horizontal bands, top to bottom
    { "id": "clients", "label": "Clients", "tone": "blue",
      "nodes": [ { "id": "web", "label": "Web App", "sub": "Next.js", "kind": "client", "metric": "2,400 req/s", "status": "ok", "col": 0 } ] }
  ],
  "edges": [ { "id": "call", "from": "web", "to": "gw", "label": "HTTPS" } ],
  "scenes": [                           // one tab each: 2 to 4, with 3 to 7 steps
    { "label": "Happy path", "caption": "shown before the first step",
      "steps": [
        { "edge": "call", "say": "The web app calls the gateway", "data": "POST /orders" },
        { "edge": "call", "back": true, "say": "201 comes back", "data": "201" },
        { "edges": ["a", "b"], "say": "Fan out to two services at the same time" },
        { "light": ["db"], "say": "A pause that only highlights a node" }
      ] }
  ]
}

Nodes: id (unique), label (max 19 chars), sub (max 24, or 14 with metric), kind, tone (override), col (number, optional), metric ("2,400 req/s", wobbles live), status (ok|warn|err).
Kinds: client mobile user human gateway cdn lb waf service auth worker cluster cloud external db cache search storage memory queue topic notify llm agent orchestrator tool mcp guardrail git build test deploy registry monitor scheduler chat box
Tones: blue green purple orange red teal gray.
Edges: id (give one when steps use it), from, to, label (max 22 chars). from equal to makes a loop on the node. Reuse an edge for the reply with "back": true instead of adding a return edge.
Layout: lanes stack top to bottom, nodes spread across the width. Use "col" to line nodes up between lanes so edges run straight. Connect nodes in the same or neighbouring lanes where possible.
Style: real example data, 1 to 3 word labels, one plain sentence per "say" (max 110 chars), one running example through all scenes, and one scene that shows a failure.
`;
