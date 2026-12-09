// Minimal MCP server over stdio (newline-delimited JSON-RPC 2.0). No dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { PROFILES } from './profiles.mjs';
import { EXAMPLES } from './examples.gen.mjs';
import { SPEC_GUIDE } from './guide.mjs';
import { lintSpec } from './lint.mjs';
import { renderHtml } from './html.mjs';
import { renderSvg } from './svg.mjs';

const MCP_TOOLS = [
  { name: 'archmotion_guide', description: 'Read this first. Returns the diagram spec format and the style rules. Pass a profile id to also get that profile\'s patterns.', inputSchema: { type: 'object', properties: { profile: { type: 'string', enum: Object.keys(PROFILES) } } } },
  { name: 'archmotion_template', description: 'Returns a complete, lint-clean starter spec for a profile (agentic, infra, e2e, cicd). Edit it instead of starting from nothing.', inputSchema: { type: 'object', properties: { profile: { type: 'string', enum: Object.keys(EXAMPLES) } }, required: ['profile'] } },
  { name: 'archmotion_lint', description: 'Validate a spec. Returns errors (must fix) and warnings (layout and profile advice). Fix all of them before rendering.', inputSchema: { type: 'object', properties: { spec: { type: 'object' } }, required: ['spec'] } },
  { name: 'archmotion_render', description: 'Render a spec to a self-contained animated HTML page or an animated SVG (for READMEs). With "path" it writes the file and returns the path; without it, it returns the content.', inputSchema: { type: 'object', properties: { spec: { type: 'object' }, format: { type: 'string', enum: ['html', 'svg'] }, path: { type: 'string' }, scene: { type: 'number' }, theme: { type: 'string', enum: ['light', 'dark'] }, accent: { type: 'string' } }, required: ['spec'] } },
];

function mcpCall(name, a = {}) {
  if (name === 'archmotion_guide') {
    const p = a.profile && PROFILES[a.profile];
    return SPEC_GUIDE + (p ? `\nProfile "${p.id}": ${p.summary}\nSuggested lanes: ${p.lanes.map((l) => `${l.label} (${l.tone})`).join(', ')}\nSuggested kinds: ${p.kinds.join(' ')}\nPatterns:\n- ${p.patterns.join('\n- ')}\n` : `\nProfiles: ${Object.values(PROFILES).map((x) => `${x.id} (${x.title})`).join('; ')}\n`);
  }
  if (name === 'archmotion_template') {
    if (!EXAMPLES[a.profile]) throw new Error('unknown profile: ' + a.profile);
    return JSON.stringify(EXAMPLES[a.profile], null, 2);
  }
  if (name === 'archmotion_lint') {
    const r = lintSpec(a.spec);
    return r.errors.length || r.warnings.length ? `${r.errors.length} error(s), ${r.warnings.length} warning(s)\n` + [...r.errors.map((e) => 'ERROR ' + e), ...r.warnings.map((w) => 'warn  ' + w)].join('\n') : 'clean: no errors or warnings';
  }
  if (name === 'archmotion_render') {
    const fmt = a.format === 'svg' ? 'svg' : 'html';
    const out = fmt === 'svg' ? renderSvg(a.spec, { scene: a.scene, theme: a.theme, accent: a.accent }) : renderHtml(a.spec, { theme: a.theme, accent: a.accent });
    if (a.path) { fs.mkdirSync(path.dirname(path.resolve(a.path)), { recursive: true }); fs.writeFileSync(a.path, out); return `wrote ${path.resolve(a.path)} (${out.length} bytes)`; }
    return out;
  }
  throw new Error('unknown tool: ' + name);
}

export function runMcp() {
  const send = (m) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
  let buf = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch { send({ id: null, error: { code: -32700, message: 'parse error' } }); continue; }
      if (msg.id === undefined) continue; // notification
      try {
        if (msg.method === 'initialize') send({ id: msg.id, result: { protocolVersion: msg.params?.protocolVersion || '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'archmotion', version: '0.1.0' } } });
        else if (msg.method === 'ping') send({ id: msg.id, result: {} });
        else if (msg.method === 'tools/list') send({ id: msg.id, result: { tools: MCP_TOOLS } });
        else if (msg.method === 'tools/call') {
          try { send({ id: msg.id, result: { content: [{ type: 'text', text: String(mcpCall(msg.params.name, msg.params.arguments)) }] } }); }
          catch (e) { send({ id: msg.id, result: { isError: true, content: [{ type: 'text', text: String(e.message) }] } }); }
        } else send({ id: msg.id, error: { code: -32601, message: 'method not found: ' + msg.method } });
      } catch (e) { send({ id: msg.id, error: { code: -32603, message: String(e.message) } }); }
    }
  });
}
