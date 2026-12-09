// Spec normalisation and validation. Never throws: returns { spec, errors, warnings }.
import { KINDS, TONES } from './icons.mjs';
import { PROFILES } from './profiles.mjs';

export function normalizeSpec(input) {
  const errors = [], warnings = [];
  const raw = input && typeof input === 'object' ? input : {};
  const spec = {
    title: String(raw.title || 'Untitled diagram'),
    subtitle: raw.subtitle ? String(raw.subtitle) : '',
    headline: raw.headline ? String(raw.headline) : '',
    profile: raw.profile && PROFILES[raw.profile] ? raw.profile : 'generic',
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    accent: typeof raw.accent === 'string' && /^#[0-9a-f]{3,8}$/i.test(raw.accent) ? raw.accent : '',
    speed: Number(raw.speed) > 100 ? Number(raw.speed) : 1300,
    lanes: [], edges: [], scenes: [],
  };
  if (raw.profile && !PROFILES[raw.profile]) warnings.push(`unknown profile "${raw.profile}": using "generic"`);
  if (!Array.isArray(raw.lanes) || !raw.lanes.length) { errors.push('"lanes" must be a non-empty array'); return { spec, errors, warnings }; }

  const ids = new Set();
  raw.lanes.forEach((l, li) => {
    const lane = { id: String(l.id || `lane${li + 1}`), label: String(l.label ?? l.id ?? ''), tone: l.tone || 'gray', nodes: [] };
    if (!TONES.includes(lane.tone)) { errors.push(`lane "${lane.id}": unknown tone "${lane.tone}" (use ${TONES.join(', ')})`); lane.tone = 'gray'; }
    if (!Array.isArray(l.nodes) || !l.nodes.length) errors.push(`lane "${lane.id}" has no nodes`);
    (l.nodes || []).forEach((n) => {
      if (!n || !n.id) { errors.push(`lane "${lane.id}": a node has no "id"`); return; }
      if (ids.has(n.id)) { errors.push(`duplicate node id "${n.id}"`); return; }
      ids.add(n.id);
      const kind = n.kind || 'box';
      if (!KINDS[kind]) warnings.push(`node "${n.id}": unknown kind "${kind}", drawn as "box"`);
      const k = KINDS[kind] || KINDS.box;
      const tone = n.tone || k.tone;
      if (!TONES.includes(tone)) errors.push(`node "${n.id}": unknown tone "${tone}"`);
      const node = { id: String(n.id), label: String(n.label ?? n.id), sub: n.sub ? String(n.sub) : '', kind: KINDS[kind] ? kind : 'box', tone: TONES.includes(tone) ? tone : 'gray', icon: k.icon, metric: n.metric ? String(n.metric) : '', status: ['ok', 'warn', 'err'].includes(n.status) ? n.status : '' };
      if (n.col != null) { if (typeof n.col !== 'number' || n.col < 0) errors.push(`node "${n.id}": "col" must be a number >= 0`); else node.col = n.col; }
      if (node.label.length > 19) warnings.push(`node "${node.id}": label is ${node.label.length} chars, over 19: it will be cut off`);
      if (node.sub.length > (node.metric ? 14 : 24)) warnings.push(`node "${node.id}": sub is too long (${node.sub.length} chars, max ${node.metric ? 14 : 24})`);
      lane.nodes.push(node);
    });
    spec.lanes.push(lane);
  });
  if (errors.length) return { spec, errors, warnings };

  const eids = new Set();
  (raw.edges || []).forEach((e, i) => {
    if (!e || !ids.has(e.from) || !ids.has(e.to)) { errors.push(`edge #${i + 1}: "from" and "to" must be node ids (got "${e && e.from}" -> "${e && e.to}")`); return; }
    const id = String(e.id || `${e.from}->${e.to}`);
    if (eids.has(id)) { errors.push(`duplicate edge id "${id}": give edges between the same nodes explicit ids`); return; }
    eids.add(id);
    spec.edges.push({ id, from: e.from, to: e.to, label: e.label ? String(e.label) : '' });
    if (e.label && String(e.label).length > 22) warnings.push(`edge "${id}": label is long (${String(e.label).length} chars)`);
  });
  if (!spec.edges.length) errors.push('"edges" must not be empty');

  const used = new Set(), back = new Set();
  (raw.scenes || []).forEach((s, si) => {
    const scene = { label: String(s.label || `Scene ${si + 1}`), caption: s.caption ? String(s.caption) : '', steps: [] };
    (s.steps || []).forEach((st, k) => {
      const o = typeof st === 'string' ? { edge: st } : st || {};
      const list = [];
      const push = (x) => {
        const it = typeof x === 'string' ? { edge: x } : x;
        if (!it || !eids.has(it.edge)) { errors.push(`scene "${scene.label}" step ${k + 1}: unknown edge "${it && it.edge}"`); return; }
        used.add(it.edge);
        if (it.back) back.add(it.edge);
        list.push({ edge: it.edge, back: !!it.back, data: it.data ? String(it.data) : '' });
      };
      if (o.edge) push({ edge: o.edge, back: o.back, data: o.data });
      (o.edges || []).forEach(push);
      const light = (o.light || []).filter((id) => { if (!ids.has(id)) { errors.push(`scene "${scene.label}" step ${k + 1}: unknown node "${id}" in "light"`); return false; } return true; });
      if (!list.length && !light.length && !o.say) { warnings.push(`scene "${scene.label}" step ${k + 1} does nothing`); return; }
      const say = o.say ? String(o.say) : '';
      if (say.length > 110) warnings.push(`scene "${scene.label}" step ${k + 1}: "say" is ${say.length} chars: keep captions under 110`);
      if (!say) warnings.push(`scene "${scene.label}" step ${k + 1}: add a "say" caption`);
      scene.steps.push({ edges: list, light, say, ms: Number(o.ms) > 100 ? Number(o.ms) : 0 });
    });
    if (!scene.steps.length) errors.push(`scene "${scene.label}" has no steps`);
    spec.scenes.push(scene);
  });
  if (!spec.scenes.length) errors.push('"scenes" must have at least one scene');
  spec.edges.forEach((e) => { e.bi = back.has(e.id); if (!used.has(e.id)) warnings.push(`edge "${e.id}" is never used in a scene`); });
  spec.lanes.forEach((l) => l.nodes.forEach((n) => {
    const touched = spec.edges.some((e) => e.from === n.id || e.to === n.id);
    if (!touched) warnings.push(`node "${n.id}" has no edges`);
  }));
  return { spec, errors, warnings };
}
