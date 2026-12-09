# archmotion

**Ask your AI for an animated architecture diagram. Get one HTML page, an animated SVG for your README, or a video.**

<p align="center"><img src="docs/demo.gif" alt="archmotion demo: a multi-agent flow" width="720"></p>

archmotion is a skill, a plugin and an MCP server that teach your coding agent (Claude Code, Codex, Kiro, Pi, Cursor and others) to draw diagrams that show how a system *behaves*: packets travel between components, steps are narrated, failures are shown. The agent writes a small JSON spec; archmotion does layout, routing, animation and export.

> *"Diagram how our checkout works, include what happens when the token expired."*
> *"Animate the agent loop in this repo for the README."*
> *"Make a vertical video of our deploy pipeline with a rollback."*

It ships a profile for each kind of system, so the agent follows the patterns that make that kind of diagram clear:

| Profile | Use it for |
|---|---|
| `agentic` | orchestrator, sub-agents, tools, MCP, memory, human approval |
| `infra` | CDN, WAF, load balancer, cluster, data, failover |
| `e2e` | one user journey through client, gateway, services, data, async (event-driven too) |
| `cicd` | commit to production, gates, rollback |
| `generic` | anything else |

## Add it to your AI

Pick your tool. All options give the agent the same skill. You need **Node 18 or newer** on the machine where the agent runs; nothing else for HTML and SVG.

### Claude Code

Plugin (from GitHub):

```
/plugin marketplace add guilherme-am/archmotion
/plugin install archmotion@archmotion
```

Or as a plain skill, from a clone of this repo:

```bash
node bin/archmotion.mjs install-skill --target claude --global     # copies to ~/.claude/skills/archmotion
```

### Codex

Codex reads skills from `.agents/skills` in your repository (from where you launch it up to the repo root).

```bash
node bin/archmotion.mjs install-skill --target agents              # this project:   ./.agents/skills/archmotion
node bin/archmotion.mjs install-skill --target agents --global     # all projects:   ~/.agents/skills/archmotion
```

### Kiro, Pi and other agents

```bash
node bin/archmotion.mjs install-skill --target kiro                # ./.kiro/skills/archmotion
node bin/archmotion.mjs install-skill --target pi --global         # ~/.pi/agent/skills/archmotion
npx skills add guilherme-am/archmotion                              # many agents, via the skills CLI
```

No skills support? Paste this into the tool's `AGENTS.md`:

```markdown
## Diagrams
To draw an architecture or flow diagram, use archmotion: `node /path/to/archmotion/dist/archmotion.mjs`.
Run `guide <profile>`, `init <profile> spec.json`, edit the spec with real names from this codebase,
`lint` until clean, then `render` / `svg` / `video`. Never hand-write SVG for diagrams.
```

### MCP server (clients without a shell)

```json
{ "mcpServers": { "archmotion": { "command": "node", "args": ["/absolute/path/to/archmotion/dist/archmotion.mjs", "mcp"] } } }
```

Tools: `archmotion_guide`, `archmotion_template`, `archmotion_lint`, `archmotion_render` (HTML or SVG). Video export needs a browser, so it is CLI-only.

## Check that it works

Do this once after installing. It takes two minutes.

1. **Start a new session** in your tool (skills and plugins load at startup).
2. **See that the skill is registered.**
   - Claude Code: run `/plugin` (plugin) or `/skills`, and look for `archmotion`. To test straight from a clone without installing, start with `claude --plugin-dir ./archmotion`.
   - Codex: run `/skills` in the CLI or IDE extension, and look for `archmotion`.
3. **Ask for a diagram that needs the skill's rules:**
   > Draw an animated architecture diagram of a multi-agent research assistant: an orchestrator, three sub-agents, a search tool and a human approval step. Include one failure scene.
4. **A correct run looks like this:** the agent reads the skill, runs `init`, edits a spec, runs `lint` until clean, renders an `.html` file, and opens or shows a still of it. If it hand-writes SVG instead, the skill did not load: check the install folder and restart.
5. **Open the HTML.** It should play on its own, with scene tabs and a step list on the right.

Still stuck? `node bin/archmotion.mjs lint examples/agentic.json --strict` proves the tool itself works, independent of any AI client.

## Gallery

Each is an animated SVG (GitHub plays it). The interactive HTML players are in `docs/gallery/`.

| | |
|---|---|
| <img src="docs/gallery/agentic.svg" alt="agentic"><br>**agentic**: plan and delegate, tool approval, failure and retry | <img src="docs/gallery/e2e.svg" alt="e2e"><br>**e2e**: place an order, browse, expired session |
| <img src="docs/gallery/infra.svg" alt="infra"><br>**infra**: cache hit, miss, primary failover | <img src="docs/gallery/cicd.svg" alt="cicd"><br>**cicd**: merge, red build blocked, rollback |

Also: `examples/events.json` (event fan-out with a dead-letter queue) and `examples/generic.json`.

## What you get

- **HTML**: one self-contained page with play, pause, step, speed, scene tabs, light and dark, and an *Edit spec* box that re-renders live.
- **Animated SVG**: no script, plays inside GitHub READMEs, issues and PRs.
- **PNG, MP4, GIF, WebM**, including vertical 1080x1920 with a headline and a step list for social posts. Needs Playwright or Puppeteer with Chrome, plus ffmpeg for video.
- **A linter** that catches arrows through boxes, labels that overlap or get cut off, and profile problems such as "no failure scene".

## Run it by hand (no AI)

```bash
git clone https://github.com/guilherme-am/archmotion && cd archmotion

node bin/archmotion.mjs init agentic my-flow.json        # agentic | infra | e2e | cicd | events | generic
node bin/archmotion.mjs lint my-flow.json               # errors and layout advice
node bin/archmotion.mjs render my-flow.json -o my-flow.html
node bin/archmotion.mjs svg my-flow.json -o my-flow.svg
node bin/archmotion.mjs video my-flow.json clip.mp4 --vertical     # also .gif .png .webm
node bin/archmotion.mjs guide agentic                    # full spec format and style rules
```

Every output embeds its spec, so `archmotion spec my-flow.html` prints it back. `schema.json` gives editor autocomplete.

### The spec in 30 seconds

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

## How it works

```
spec.json --> normalize + lint --> layout (lanes, columns, orthogonal routes)
                                      |
                  +-------------------+--------------------+
                  v                   v                    v
             HTML player        animated SVG (SMIL)    frame-by-frame capture
         (pure fn of scene,t)   no script, GitHub-safe   Chrome + ffmpeg -> PNG/MP4/GIF
```

The player computes everything from `(scene, time)`, so live playback, stepping and video capture share one code path and frames are deterministic. No runtime dependencies.

## Status

Verified: every example lints clean under `--strict`; 12 automated tests pass on Node 18 (spec validation, layout determinism, hostile-input escaping, SVG well-formedness, CLI, single-file build, MCP handshake and tools); all examples checked visually; MP4, GIF and PNG export.
**Not yet verified by the author:** installing inside Claude Code, Codex, Kiro and Pi, `npx skills add`, and the plugin manifest. The paths follow each tool's documentation; please open an issue if one differs.

## Credits

Inspired by [architecture-diagram-skill](https://github.com/konraddzbik/architecture-diagram-skill) and [traceframe](https://github.com/shashankswe2020-ux/traceframe) (both MIT). archmotion is a separate implementation; no code was copied.

## Contributing

See `AGENTS.md`. `node scripts/build.mjs && node --test` must pass, and examples must stay lint-clean.

## License

MIT
