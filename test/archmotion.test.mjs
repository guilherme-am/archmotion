import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { normalizeSpec } from '../src/spec.mjs';
import { lintSpec } from '../src/lint.mjs';
import { layout } from '../src/layout.mjs';
import { renderHtml, extractSpec } from '../src/html.mjs';
import { renderSvg } from '../src/svg.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const exDir = path.join(root, 'examples');
const examples = fs.readdirSync(exDir).filter((f) => f.endsWith('.json')).map((f) => [f.replace('.json', ''), JSON.parse(fs.readFileSync(path.join(exDir, f), 'utf8'))]);
const NO_DASH = new RegExp('[\u2013\u2014]');

test('every bundled example is lint-clean (no errors, no warnings)', () => {
  for (const [name, spec] of examples) {
    const r = lintSpec(spec);
    assert.deepEqual(r.errors, [], `${name} errors`);
    assert.deepEqual(r.warnings, [], `${name} warnings`);
  }
});

test('examples contain no em or en dashes', () => {
  for (const [name, spec] of examples) assert.ok(!NO_DASH.test(JSON.stringify(spec)), name);
});

test('all four profiles plus events and generic are bundled', () => {
  const names = examples.map(([n]) => n).sort();
  assert.deepEqual(names, ['agentic', 'cicd', 'e2e', 'events', 'generic', 'infra']);
});

test('spec validation reports clear errors', () => {
  const bad = { lanes: [{ id: 'a', nodes: [{ id: 'x' }, { id: 'x' }] }], edges: [{ from: 'x', to: 'nope' }], scenes: [] };
  const r = normalizeSpec(bad);
  assert.ok(r.errors.some((e) => /duplicate node id "x"/.test(e)));
  const r2 = normalizeSpec({ lanes: [{ id: 'a', nodes: [{ id: 'x' }, { id: 'y' }] }], edges: [{ from: 'x', to: 'nope' }], scenes: [{ steps: [] }] });
  assert.ok(r2.errors.some((e) => /"from" and "to" must be node ids/.test(e)));
  const r3 = normalizeSpec({ lanes: [{ id: 'a', nodes: [{ id: 'x' }, { id: 'y' }] }], edges: [{ id: 'e', from: 'x', to: 'y' }], scenes: [{ label: 's', steps: [{ edge: 'zzz' }] }] });
  assert.ok(r3.errors.some((e) => /unknown edge "zzz"/.test(e)));
});

test('layout is deterministic and every node and edge has geometry', () => {
  for (const [, raw] of examples) {
    const { spec } = normalizeSpec(raw);
    const a = layout(spec), b = layout(spec);
    assert.deepEqual(a, b);
    spec.lanes.forEach((l) => l.nodes.forEach((n) => assert.ok(a.nodes[n.id])));
    spec.edges.forEach((e) => { assert.ok(a.edges[e.id].d.startsWith('M')); assert.ok(a.edges[e.id].len > 0); });
  }
});

test('lint catches an edge through a node and a long label', () => {
  const spec = { lanes: [
    { id: 'a', nodes: [{ id: 'top', label: 'Top', col: 0 }] },
    { id: 'b', nodes: [{ id: 'mid', label: 'A label that is far too long to fit', col: 0 }] },
    { id: 'c', nodes: [{ id: 'bot', label: 'Bottom', col: 0 }] }],
  edges: [{ id: 'skip', from: 'top', to: 'bot' }, { from: 'top', to: 'mid' }],
  scenes: [{ label: 's', steps: [{ edge: 'skip', say: 'x' }, { edge: 'top->mid', say: 'y' }] }] };
  const r = lintSpec(spec);
  assert.ok(r.warnings.some((w) => /passes through node "mid"/.test(w)), r.warnings.join('\n'));
  assert.ok(r.warnings.some((w) => /label is \d+ chars/.test(w)));
});

test('html is self-contained and round-trips the spec', () => {
  const html = renderHtml(examples[0][1]);
  assert.ok(html.startsWith('<!doctype html>'));
  assert.ok(!/<script[^>]+src=/.test(html) && !/<link[^>]+href=/.test(html), 'no external assets');
  assert.deepEqual(extractSpec(html), examples[0][1]);
  assert.equal((html.match(/<\/script>/g) || []).length, 2);
});

test('html escapes a hostile spec', () => {
  const spec = JSON.parse(JSON.stringify(examples.find(([n]) => n === 'generic')[1]));
  spec.title = '</script><img src=x onerror=alert(1)>';
  const html = renderHtml(spec);
  assert.equal((html.match(/<\/script>/g) || []).length, 2);
  assert.ok(!html.includes('<img src=x'));
  assert.equal(extractSpec(html).title, spec.title);
});

test('animated svg is well formed and animates', () => {
  for (const [name, spec] of examples) {
    const svg = renderSvg(spec, { scene: 0 });
    assert.ok(svg.startsWith('<svg'), name);
    assert.ok(/<animateMotion/.test(svg) && /<animate /.test(svg), name);
    assert.ok(!/<script/i.test(svg), name);
    const stack = [];
    const body = svg.replace(/<style>[\s\S]*?<\/style>/, '');
    for (const m of body.matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g)) {
      if (m[4]) continue;
      if (m[1]) assert.equal(stack.pop(), m[2], `${name}: mismatched </${m[2]}>`);
      else stack.push(m[2]);
    }
    const opens = stack.length, closes = 0;
    assert.equal(opens, closes, `${name}: unclosed tags ${stack.join(',')}`);
  }
});

function cli(...args) { return spawnSync('node', [path.join(root, 'bin/archmotion.mjs'), ...args], { encoding: 'utf8' }); }

test('cli: init then lint then render', () => {
  const tmp = fs.mkdtempSync(path.join(root, '.t-'));
  try {
    const spec = path.join(tmp, 's.json');
    assert.equal(cli('init', 'agentic', spec).status, 0);
    assert.equal(cli('lint', spec, '--strict').status, 0);
    assert.equal(cli('render', spec, '-o', path.join(tmp, 'o.html')).status, 0);
    assert.equal(cli('svg', spec, '-o', path.join(tmp, 'o.svg'), '--scene', '1').status, 0);
    const back = cli('spec', path.join(tmp, 'o.html'));
    assert.equal(JSON.parse(back.stdout).title, 'Multi-agent research assistant');
    assert.notEqual(cli('lint', path.join(tmp, 'missing.json')).status, 0);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('single-file build behaves like the sources', () => {
  for (const file of ['dist/archmotion.mjs', 'skills/archmotion/scripts/archmotion.mjs']) {
    const r = spawnSync('node', [path.join(root, file), 'lint', path.join(exDir, 'cicd.json'), '--strict'], { encoding: 'utf8' });
    assert.equal(r.status, 0, file + ' ' + r.stderr);
    const g = spawnSync('node', [path.join(root, file), 'guide', 'infra'], { encoding: 'utf8' });
    assert.match(g.stdout, /Profile "infra"/);
  }
});

test('mcp server: initialize, list, lint, render', async () => {
  const p = spawn('node', [path.join(root, 'bin/archmotion.mjs'), 'mcp']);
  const lines = [];
  let buf = '';
  p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { lines.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); } });
  const send = (o) => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...o }) + '\n');
  const waitFor = async (id) => { for (let i = 0; i < 200; i++) { const m = lines.find((x) => x.id === id); if (m) return m; await new Promise((r) => setTimeout(r, 20)); } throw new Error('timeout ' + id); };
  try {
    send({ id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 't', version: '0' } } });
    assert.equal((await waitFor(1)).result.serverInfo.name, 'archmotion');
    send({ method: 'notifications/initialized' });
    send({ id: 2, method: 'tools/list' });
    const names = (await waitFor(2)).result.tools.map((t) => t.name);
    assert.deepEqual(names, ['archmotion_guide', 'archmotion_template', 'archmotion_lint', 'archmotion_render']);
    send({ id: 3, method: 'tools/call', params: { name: 'archmotion_lint', arguments: { spec: examples[0][1] } } });
    assert.match((await waitFor(3)).result.content[0].text, /^clean/);
    send({ id: 4, method: 'tools/call', params: { name: 'archmotion_render', arguments: { spec: examples[0][1], format: 'svg' } } });
    assert.match((await waitFor(4)).result.content[0].text, /^<svg/);
    send({ id: 5, method: 'tools/call', params: { name: 'archmotion_template', arguments: { profile: 'nope' } } });
    assert.equal((await waitFor(5)).result.isError, true);
  } finally { p.kill(); }
});
