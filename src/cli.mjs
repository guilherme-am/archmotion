// Command line interface.
import fs from 'node:fs';
import path from 'node:path';
import { PROFILES } from './profiles.mjs';
import { EXAMPLES } from './examples.gen.mjs';
import { SPEC_GUIDE } from './guide.mjs';
import { lintSpec } from './lint.mjs';
import { renderHtml, extractSpec } from './html.mjs';
import { renderSvg } from './svg.mjs';
import { renderMedia } from './video.mjs';
import { runMcp } from './mcp.mjs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const HELP = `archmotion: animated architecture diagrams from a JSON spec

  archmotion guide [profile]               spec format and style rules
  archmotion init <profile> [file.json]    starter spec: ${Object.keys(EXAMPLES).join(' | ')}
  archmotion lint <spec.json> [--strict]   errors and warnings
  archmotion render <spec.json> [-o out.html] [--theme light|dark] [--accent #hex]
  archmotion svg <spec.json> [-o out.svg] [--scene N]    animated SVG for READMEs
  archmotion video <spec.json> <out.png|mp4|gif|webm> [--vertical] [--scene N | --all] [--at SEC] [--fps N] [--size WxH]
  archmotion spec <file.html|svg>          print the spec embedded in a rendered file
  archmotion gallery <outdir>              render every bundled example (html + svg + png)
  archmotion install-skill [--target claude|agents|kiro|pi] [--global]   copy the agent skill into a skills folder
  archmotion mcp                           run as an MCP server on stdio
`;

function cliArgs(argv) {
  const pos = [], flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-o') flags.o = argv[++i];
    else if (a.startsWith('--')) {
      const k = a.slice(2);
      if (['strict', 'vertical', 'all', 'global'].includes(k)) flags[k] = true;
      else flags[k] = argv[++i];
    } else pos.push(a);
  }
  return { pos, flags };
}

function cliReadSpec(file) {
  if (!file) throw new Error('missing spec file');
  const txt = file === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(file, 'utf8');
  if (/\.(html?|svg)$/i.test(file)) return extractSpec(txt);
  try { return JSON.parse(txt); } catch (e) { throw new Error(`${file} is not valid JSON: ${e.message}`); }
}

const CLI_TARGETS = { claude: ['.claude', 'skills'], agents: ['.agents', 'skills'], kiro: ['.kiro', 'skills'], pi: ['.pi', 'skills'] };

function cliSkillDir() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return [path.join(here, '..', 'skills', 'archmotion'), path.join(here, '..')].find((d) => fs.existsSync(path.join(d, 'SKILL.md')));
}

function cliInstallSkill(flags) {
  const src = cliSkillDir();
  if (!src) throw new Error('skill folder not found next to this script: clone the repo or install the npm package');
  const target = flags.target || 'agents';
  if (!CLI_TARGETS[target]) throw new Error(`unknown target "${target}". Choose: ${Object.keys(CLI_TARGETS).join(', ')}`);
  const base = flags.global ? (target === 'pi' ? path.join(os.homedir(), '.pi', 'agent', 'skills') : path.join(os.homedir(), ...CLI_TARGETS[target])) : path.join(process.cwd(), ...CLI_TARGETS[target]);
  const dest = path.join(base, 'archmotion');
  fs.mkdirSync(base, { recursive: true });
  fs.cpSync(src, dest, { recursive: true });
  console.log(`installed skill to ${dest}`);
}

function cliReport(r, strict) {
  r.errors.forEach((e) => console.error('error: ' + e));
  r.warnings.forEach((w) => console.error('warn:  ' + w));
  if (r.errors.length || (strict && r.warnings.length)) { process.exitCode = 1; return false; }
  return true;
}

function cliWrite(file, data) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, data);
  console.log(`wrote ${file}`);
}

export async function main(argv) {
  const [cmd, ...rest] = argv;
  const { pos, flags } = cliArgs(rest);
  try {
    switch (cmd) {
      case undefined: case 'help': case '--help': case '-h': console.log(HELP); break;
      case 'guide': {
        const p = pos[0] && PROFILES[pos[0]];
        console.log(SPEC_GUIDE);
        if (p) console.log(`Profile "${p.id}": ${p.summary}\nSuggested lanes: ${p.lanes.map((l) => l.label).join(' / ')}\nSuggested kinds: ${p.kinds.join(' ')}\nPatterns:\n- ${p.patterns.join('\n- ')}`);
        else console.log('Profiles:\n' + Object.values(PROFILES).map((x) => `  ${x.id.padEnd(8)} ${x.summary}`).join('\n'));
        break;
      }
      case 'init': {
        const name = pos[0] || 'generic';
        if (!EXAMPLES[name]) throw new Error(`unknown profile "${name}". Choose: ${Object.keys(EXAMPLES).join(', ')}`);
        const text = JSON.stringify(EXAMPLES[name], null, 2) + '\n';
        if (pos[1]) cliWrite(pos[1], text); else process.stdout.write(text);
        break;
      }
      case 'lint': {
        const r = lintSpec(cliReadSpec(pos[0]));
        if (cliReport(r, flags.strict)) console.log(`ok: ${r.spec.lanes.length} lanes, ${r.spec.edges.length} edges, ${r.spec.scenes.length} scenes${r.warnings.length ? `, ${r.warnings.length} warning(s)` : ''}`);
        break;
      }
      case 'render': {
        const spec = cliReadSpec(pos[0]);
        if (!cliReport(lintSpec(spec), flags.strict)) break;
        cliWrite(flags.o || pos[0].replace(/\.[^.]+$/, '') + '.html', renderHtml(spec, { theme: flags.theme, accent: flags.accent }));
        break;
      }
      case 'svg': {
        const spec = cliReadSpec(pos[0]);
        if (!cliReport(lintSpec(spec), flags.strict)) break;
        cliWrite(flags.o || pos[0].replace(/\.[^.]+$/, '') + '.svg', renderSvg(spec, { scene: Number(flags.scene) || 0, theme: flags.theme, accent: flags.accent }));
        break;
      }
      case 'video': {
        const spec = cliReadSpec(pos[0]);
        if (!pos[1]) throw new Error('usage: archmotion video <spec.json> <out.png|mp4|gif|webm>');
        if (!cliReport(lintSpec(spec), flags.strict)) break;
        await renderMedia(spec, pos[1], { vertical: flags.vertical, scene: Number(flags.scene) || 0, all: flags.all, at: flags.at != null ? Number(flags.at) : null, fps: Number(flags.fps) || 0, size: flags.size, theme: flags.theme, accent: flags.accent });
        console.log(`wrote ${pos[1]}`);
        break;
      }
      case 'spec': console.log(JSON.stringify(cliReadSpec(pos[0]), null, 2)); break;
      case 'gallery': {
        const dir = pos[0] || 'docs/gallery';
        for (const [name, spec] of Object.entries(EXAMPLES)) {
          cliWrite(path.join(dir, name + '.html'), renderHtml(spec));
          cliWrite(path.join(dir, name + '.svg'), renderSvg(spec));
          try { await renderMedia(spec, path.join(dir, name + '.png'), {}); console.log(`wrote ${path.join(dir, name + '.png')}`); } catch (e) { console.error('skipped png: ' + e.message.split('\n')[0]); }
        }
        break;
      }
      case 'install-skill': cliInstallSkill(flags); break;
      case 'mcp': runMcp(); break;
      default: console.error(`unknown command "${cmd}"\n\n${HELP}`); process.exitCode = 2;
    }
  } catch (e) {
    console.error('error: ' + e.message);
    process.exitCode = 1;
  }
}
