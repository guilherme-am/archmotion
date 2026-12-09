# archmotion

**Animated architecture diagrams from a small JSON spec.** One self-contained HTML page, an animated SVG that plays inside GitHub READMEs, and PNG/MP4/GIF (including vertical 9:16 for social). Built so an AI agent can draw them for you, and so you can drop the same thing into Claude Code, Codex, Kiro, Pi, Cursor or any MCP client.

<p align="center"><img src="docs/demo.gif" alt="archmotion demo: a multi-agent flow" width="720"></p>

## Why

Static boxes and arrows do not show *how* a system behaves. Animated ones usually mean a video editor or hand-written SVG. archmotion splits the job: **you or your agent describe what exists and what happens** (lanes, nodes, edges, scenes); **the renderer does layout, routing, packets, themes and playback.**

It ships **profiles**, one per kind of system, so the diagram follows the patterns that make that kind of system understandable:

| Profile | For | Lint checks, for example |
|---|---|---|
| `agentic` | orchestrator, sub-agents, tools, MCP, memory, human approval | LLM node present, every tool is called by an agent, a failure or retry scene exists |
| `infra` | CDN, WAF, load balancer, cluster, data, failover | an edge node, a data node, observability |
| `e2e` | one user journey: client, gateway, services, data, async (also event-driven) | a start, a data store, labelled calls |
| `cicd` | commit to production, gates, rollback | a trigger, a target, a failing-build or rollback scene |
| `generic` | anything else | schema and layout only |

## Gallery

Each is an animated SVG (GitHub plays it). Open the HTML versions in `docs/gallery/` for the interactive player.

| | |
|---|---|
| <img src="docs/gallery/agentic.svg" alt="agentic"><br>**agentic**: plan and delegate, tool approval, failure and retry | <img src="docs/gallery/e2e.svg" alt="e2e"><br>**e2e**: place an order, browse, expired session |
| <img src="docs/gallery/infra.svg" alt="infra"><br>**infra**: cache hit, miss, primary failover | <img src="docs/gallery/cicd.svg" alt="cicd"><br>**cicd**: merge, red build blocked, rollback |

Also: `examples/events.json` (event fan-out with a dead-letter queue) and `examples/generic.json` (smallest useful diagram).

## Quick start

Needs Node 18 or newer. No install, no dependencies.

```bash
git clone https://github.com/guilherme-am/archmotion && cd archmotion

node bin/archmotion.mjs init agentic my-flow.json     # starter spec (agentic | infra | e2e | cicd | events | generic)
node bin/archmotion.mjs lint my-flow.json             # errors and layout advice
node bin/archmotion.mjs render my-flow.json -o my-flow.html
node bin/archmotion.mjs svg my-flow.json -o my-flow.svg        # for READMEs, PRs, issues
node bin/archmotion.mjs video my-flow.json clip.mp4 --vertical # 1080x1920; also .gif .png .webm
```

The rendered HTML has play, pause, step, speed, scene tabs, light and dark, and an **Edit spec** box that re-renders live. Every output embeds its spec: `archmotion spec my-flow.html` prints it back.

`video` and `.png` need Playwright (or Puppeteer) with Chrome; `.mp4`, `.gif` and `.webm` also need ffmpeg. Everything else has no requirements.

## The spec in 30 seconds

```json
{
  "title": "Orders platform", "profile": "e2e",
  "lanes": [
    { "id": "clients", "label": "Clients", "tone": "blue", "nodes": [{ "id": "web", "label": "Web App", "sub": "Next.js", "kind": "client" }] },
    { "id": "edge", "label": "Edge", "tone": "blue", "nodes": [{ "id": "gw", "label": "API Gateway", "kind": "gateway", "metric": "2,431 req/s" }] }
  ],
  "edges": [{ "id": "call", "from": "web", "to": "gw", "label": "HTTPS" }],
  "scenes": [{ "label": "Happy path", "steps": [
    { "edge": "call", "data": "POST /orders", "say": "The web app calls the gateway." },
    { "edge": "call", "back": true, "data": "201", "say": "The answer comes back on the same edge." }
  ] }]
}
```

Run `archmotion guide <profile>` for the full format, node kinds, tones and style rules, or use `schema.json` for editor autocomplete. The same text is in `skills/archmotion/references/`.

## Use it from your AI tool

Two integrations, same engine. Pick what your tool supports; both can coexist.

### A. Skill (recommended): the agent learns the whole workflow

The skill in `skills/archmotion/` follows the open [Agent Skills](https://agentskills.io) format. It is **self-contained**: it bundles a single-file build of the CLI, so it needs nothing but `node`.

```bash
npx skills add guilherme-am/archmotion          # many agents, via the skills CLI

# or copy it yourself with the bundled helper (run from a clone):
node bin/archmotion.mjs install-skill --target claude --global   # ~/.claude/skills
node bin/archmotion.mjs install-skill --target agents            # ./.agents/skills   (Codex, Pi and others read this)
node bin/archmotion.mjs install-skill --target kiro              # ./.kiro/skills
node bin/archmotion.mjs install-skill --target pi --global       # ~/.pi/agent/skills
```

Claude Code can also install the repo as a plugin: `/plugin marketplace add guilherme-am/archmotion` then `/plugin install archmotion`.

Then ask in plain words: *"Diagram how our checkout flow works, with a failure scene"*, *"animate the agent loop in this repo for the README"*, *"make a vertical video of the deploy pipeline"*.

### B. MCP server: for clients without a shell

```json
{ "mcpServers": { "archmotion": { "command": "node", "args": ["/absolute/path/to/archmotion/dist/archmotion.mjs", "mcp"] } } }
```

Tools: `archmotion_guide`, `archmotion_template`, `archmotion_lint`, `archmotion_render` (HTML or SVG; with `path` it writes the file). Video export is CLI-only because it needs a browser.

### C. Plain `AGENTS.md` (Kiro, Codex, Cursor, Copilot, Gemini CLI, Pi, ...)

If a tool has no skills support, add this to its `AGENTS.md` (or Kiro steering file):

```markdown
## Diagrams
To draw an architecture or flow diagram, use archmotion (`node /path/to/archmotion/dist/archmotion.mjs`).
Run `guide <profile>`, `init <profile> spec.json`, edit the spec with real names from this codebase,
`lint` until clean, then `render`/`svg`/`video`. Never hand-write SVG for diagrams.
```

## How it works

```
spec.json --> normalize + lint --> layout (lanes, columns, orthogonal routes)
                                      |
                  +-------------------+--------------------+
                  v                   v                    v
             HTML player        animated SVG (SMIL)    frame-by-frame capture
         (pure fn of scene,t)   no script, GitHub-safe   Chrome + ffmpeg -> PNG/MP4/GIF
```

The player computes everything from `(scene, time)`, so live playback, step-through and video capture are the same code and frames are deterministic.

## Status

Verified in this repository: all examples lint clean under `--strict`; 12 automated tests (spec validation, layout determinism, hostile-input escaping, SVG well-formedness, CLI, single-file build, MCP handshake and tools); visual checks of every example; MP4, GIF and PNG export.
**Not yet tested by the author:** installing the skill inside Claude Code, Codex, Kiro and Pi, `npx skills add`, and the Claude Code plugin manifest. The skill folders follow each tool's documented location; please open an issue if one differs.

## Credits

Inspired by [architecture-diagram-skill](https://github.com/konraddzbik/architecture-diagram-skill) and [traceframe](https://github.com/shashankswe2020-ux/traceframe) (both MIT). archmotion is a separate implementation; no code was copied.

## Contributing

See `AGENTS.md`. `node scripts/build.mjs && node --test test/*.test.mjs` must pass, and examples must stay lint-clean.

## License

MIT
