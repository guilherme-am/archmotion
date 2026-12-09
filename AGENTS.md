# AGENTS.md

Guidance for AI coding agents working **on this repository**. If you only want to *use* archmotion to draw a diagram, load `skills/archmotion/SKILL.md` instead.

## What this is

A zero-dependency Node (>=18) tool that turns a JSON spec into an animated architecture diagram: interactive HTML, animated SVG, PNG/MP4/GIF. Profiles (`agentic`, `infra`, `e2e`, `cicd`, `generic`) carry purpose-specific lint rules.

## Layout

- `src/spec.mjs` normalise and validate. `src/lint.mjs` adds geometry and profile checks. `src/profiles.mjs` profile presets and checks.
- `src/layout.mjs` lanes, columns, orthogonal edge routing. `src/draw.mjs` static SVG and the shared CSS. `src/icons.mjs` icons and node kinds.
- `src/client.js` browser player (a pure function of scene and time, so seek and video capture are deterministic). `src/html.mjs` page template. `src/svg.mjs` SMIL animated SVG.
- `src/video.mjs` PNG/MP4/GIF via Playwright or Puppeteer plus ffmpeg. `src/mcp.mjs` stdio MCP server. `src/cli.mjs` commands.
- `examples/*.json` are the sources of truth for the gallery, `init` and the tests.
- **Generated, committed, never edit by hand:** `src/client.gen.mjs`, `src/examples.gen.mjs`, `dist/archmotion.mjs`, `skills/archmotion/scripts/archmotion.mjs`, `skills/archmotion/references/*.md`. Regenerate with `node scripts/build.mjs`. CI fails if they are stale.

## Rules

- No runtime dependencies. Playwright, Puppeteer and ffmpeg are optional and only used by `video`.
- All top-level names in `src/*.mjs` that go into the bundle must be unique across files (the build checks and fails). Prefix helpers with the file's short name when in doubt.
- Output text, docs and examples use plain hyphens, never em or en dashes. A test enforces this for examples.
- Every example must stay lint-clean with `--strict`. A change to layout or lint that makes an example warn is a regression.
- Keep the player a pure function of `(scene, t)`. Do not add wall-clock state to `draw()`.

## Commands

```
node scripts/build.mjs                      # regenerate bundles
node --test                                  # tests (no glob: Node 18/20 do not expand it)
node bin/archmotion.mjs lint examples/e2e.json --strict
node bin/archmotion.mjs gallery docs/gallery   # re-render docs assets (needs Playwright + Chrome for PNGs)
```

Before finishing a layout or style change, render a still (`video <spec> out.png --at 6`) and look at it.
