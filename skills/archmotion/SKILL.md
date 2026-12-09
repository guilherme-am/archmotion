---
name: archmotion
description: Create animated, step-by-step architecture and flow diagrams as one self-contained HTML page, an animated SVG for READMEs and PRs, or MP4/GIF (including vertical 9:16 for social). Use for multi-agent and agentic flows, infra and cloud traffic, end-to-end software flows, CI/CD pipelines and event-driven systems. Triggers on "architecture diagram", "animate this flow", "show how the request flows", "diagram the agents", "explain this system visually".
license: MIT
---

# archmotion

You write a small JSON spec (lanes, nodes, edges, scenes). The renderer does layout, orthogonal routing, packets, theming and playback. **Never hand-write SVG or HTML for the diagram.**

Everything runs with `node` (18 or newer), no install, from this skill's folder:

```
node scripts/archmotion.mjs <command>
```

If your client has the archmotion MCP tools (`archmotion_guide`, `archmotion_template`, `archmotion_lint`, `archmotion_render`), use them instead of the shell. Same steps.

## 1. Pick the profile

| The user wants to show | Profile |
|---|---|
| orchestrator, sub-agents, tools, MCP, memory, human approval | `agentic` |
| traffic through CDN, WAF, load balancer, cluster, data, failover | `infra` |
| one user journey through client, gateway, services, data, async | `e2e` (event-driven too: `init events`) |
| commit to production, gates, rollback | `cicd` |
| anything else | `generic` |

Read `references/<profile>.md` for the patterns that make that kind of diagram good, and `references/spec.md` for the format.

Do not use this for a static boxes-and-arrows picture with no flow (use Mermaid), for more than about 25 nodes, or for charts of numbers.

## 2. Ground it in reality

If the user points at code, docs or an existing system, **read them first**. Every label, call and caption must match what the system really does. If you are inventing a typical system, say so in your reply.

## 3. Start from a template, then edit

```
node scripts/archmotion.mjs init <profile> spec.json
```

Replace the content, keep the structure. Rules that matter:

- 3 to 5 lanes, at most 4 nodes per lane. Set `col` so connected nodes line up between lanes.
- Labels 1 to 3 words (max 19 chars). `sub` is the tech or role (max 24 chars).
- Label every edge with the real call or protocol (max 22 chars).
- 2 to 4 scenes, 3 to 8 steps each. One question per scene. **One scene must show a failure, retry or rejection.**
- One plain sentence per step in `say` (max 110 chars). Put payloads in `data` ("POST /orders", "exit 1").
- Replies reuse the call's edge with `"back": true`. Parallel work uses `"edges": [...]`.
- One running example (one user, one order, one id) through every scene.
- Do not use em dashes or long dashes in any text; use a plain hyphen.

## 4. Lint until clean

```
node scripts/archmotion.mjs lint spec.json
```

Fix every error and every warning (edge through a node, overlapping labels, missing failure scene). `--strict` makes warnings fail.

## 5. Render

```
node scripts/archmotion.mjs render spec.json -o diagram.html      # interactive page (default, editable, shareable)
node scripts/archmotion.mjs svg spec.json -o diagram.svg          # animated SVG for README, PR, issue (--scene N)
node scripts/archmotion.mjs video spec.json clip.mp4 --vertical   # 1080x1920 for social; or .gif / .png, --all for every scene
```

Video and PNG need Playwright or Puppeteer plus Chrome, and ffmpeg for mp4/gif. If they are missing, deliver the HTML and say video needs them.
Options: `--theme light|dark`, `--accent "#hex"`. The output embeds its spec: `node scripts/archmotion.mjs spec diagram.html` prints it back.

## 6. Look before you hand over

Render a still and open it: `node scripts/archmotion.mjs video spec.json check.png --at 6`. Check that captions match the motion, labels are not cut off, and arrows do not cross boxes. Fix the spec and re-render.

## 7. Deliver

Give the user the HTML first (they can copy text and edit the spec in the page), then the SVG or video if they asked. Do not leave spec files in their project unless they want them. Offer one next step, for example another scene or a vertical video.
