// Standalone animated SVG (SMIL, no script): plays inside GitHub READMEs, issues and PRs.
import { normalizeSpec } from './spec.mjs';
import { layout, roundedPath } from './layout.mjs';
import { SVG_CSS, drawBody, esc } from './draw.mjs';

const SV_HOLD = 420;

function svTimeline(spec, scene) {
  let t = 0;
  const items = scene.steps.map((st) => {
    const dur = st.ms || (st.edges.length ? spec.speed : 1500);
    const it = { st, start: t, dur };
    t += dur + SV_HOLD;
    return it;
  });
  return { items, total: t + 800 };
}

// Build animate attrs from [timeMs, value] keyframes over a loop of `total` ms.
function svKeys(frames, total, spline) {
  const f = frames.slice().sort((a, b) => a[0] - b[0]);
  const eps = 1;
  const out = [];
  for (const [t, v] of f) {
    let tt = Math.min(Math.max(t, 0), total);
    if (out.length && tt <= out[out.length - 1][0]) tt = out[out.length - 1][0] + eps;
    out.push([tt, v]);
  }
  if (out[0][0] > 0) out.unshift([0, out[0][1]]);
  if (out[out.length - 1][0] < total) out.push([total, out[out.length - 1][1]]);
  const keyTimes = out.map(([t]) => (t / total).toFixed(5)).join(';');
  const values = out.map(([, v]) => v).join(';');
  const extra = spline ? ` calcMode="spline" keySplines="${out.slice(1).map(() => '0.5 0 0.5 1').join(';')}"` : '';
  return { keyTimes, values, extra, count: out.length };
}

const svAnim = (attr, frames, total, mode) => {
  const k = svKeys(frames, total, mode === 'spline');
  const calc = mode === 'discrete' ? ' calcMode="discrete"' : mode === 'spline' ? k.extra : ' calcMode="linear"';
  return `<animate attributeName="${attr}" dur="${total}ms" repeatCount="indefinite" values="${k.values}" keyTimes="${k.keyTimes}"${calc}/>`;
};

function svWrap(text, max = 92) {
  const words = text.split(/\s+/), lines = [];
  let cur = '';
  words.forEach((w) => { if ((cur + ' ' + w).trim().length > max) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); });
  if (cur) lines.push(cur);
  return lines.slice(0, 2);
}

export function renderSvg(input, opts = {}) {
  const { spec, errors } = normalizeSpec(input);
  if (errors.length) throw new Error('spec has errors:\n- ' + errors.join('\n- '));
  if (opts.theme) spec.theme = opts.theme;
  if (opts.accent) spec.accent = opts.accent;
  const si = Math.min(Math.max(opts.scene || 0, 0), spec.scenes.length - 1);
  const scene = spec.scenes[si];
  const geom = layout(spec);
  const { items, total } = svTimeline(spec, scene);
  const capY = geom.height + 8;
  const H = geom.height + 62;

  // per-edge and per-node intervals
  const edgeUse = {}, nodeOn = {}, nodeSeen = {};
  const addNode = (id, a, b) => (nodeOn[id] ||= []).push([a, b]);
  items.forEach(({ st, start, dur }) => {
    const end = start + dur;
    st.edges.forEach((e) => {
      (edgeUse[e.edge] ||= []).push({ start, end, back: e.back });
      const g = geom.edges[e.edge];
      const from = e.back ? g.to : g.from, to = e.back ? g.from : g.to;
      addNode(from, start, end);
      addNode(to, end, end + SV_HOLD + 200);
      [from, to].forEach((id, k) => { const at = k === 0 ? start : end; if (nodeSeen[id] == null || at < nodeSeen[id]) nodeSeen[id] = at; });
    });
    st.light.forEach((id) => { addNode(id, start, end + SV_HOLD); if (nodeSeen[id] == null || start < nodeSeen[id]) nodeSeen[id] = start; });
  });

  let anim = '';
  // hot paths
  const hotAnim = {};
  Object.entries(edgeUse).forEach(([id, uses]) => {
    uses.sort((a, b) => a.start - b.start);
    const op = [[0, 0]], off = [[0, uses[0].back ? 1 : -1]];
    uses.forEach((u, i) => {
      const h = u.back ? 1 : -1;
      if (i > 0) off.push([u.start - 2, 0]);
      off.push([u.start - 1, h], [u.end, 0]);
      op.push([u.start, 1], [u.end, 0.42]);
    });
    hotAnim[id] = { off: svAnim('stroke-dashoffset', off, total, 'spline'), op: svAnim('opacity', op, total, 'discrete') };
  });

  let body = drawBody(spec, geom).replace('<g id="am-pk"></g>', '');
  // inject animations into hot paths and add overlays
  body = body.replace(/<g class="edge([^"]*)" id="e-([^"]+)"><path class="e-base" d="([^"]+)"\/><path class="e-hot" d="([^"]+)"\/><\/g>/g, (m, cls, id, d1, d2) => {
    const a = hotAnim[id.replace(/&amp;/g, '&')];
    const hot = a ? `<path class="e-hot" d="${d2}" pathLength="1" stroke-dasharray="1 1">${a.off}${a.op}</path>` : `<path class="e-hot" d="${d2}"/>`;
    return `<g class="edge${cls}" id="e-${id}"><path class="e-base" d="${d1}"/>${hot}</g>`;
  });
  // node rings and "seen" outlines
  body = body.replace(/(<g class="node [^"]+" id="n-([^"]+)">)(<rect class="n-card"[^>]*\/>)(<rect class="n-ring"[^>]*)\/>/g, (m, g, id, card, ring) => {
    const nid = id.replace(/&amp;/g, '&');
    const on = nodeOn[nid] ? svMerge(nodeOn[nid]) : null;
    const frames = on ? [[0, 0], ...on.flatMap(([a, b]) => [[a, 1], [b, 0]])] : null;
    const seen = nodeSeen[nid] != null ? svAnim('opacity', [[0, 0], [nodeSeen[nid], 1]], total, 'discrete') : '';
    const rect = ring.replace('class="n-ring"', 'class="n-seen"');
    return `${g}${card}${rect}>${seen}</rect>${ring}>${frames ? svAnim('opacity', frames, total, 'discrete') : ''}</rect>`;
  });

  // packets
  let packets = '';
  items.forEach(({ st, start, dur }) => {
    const end = start + dur;
    st.edges.forEach((e) => {
      const g = geom.edges[e.edge];
      const pts = e.back ? g.pts.slice().reverse() : g.pts;
      const d = roundedPath(pts);
      const vis = svAnim('opacity', [[0, 0], [start, 1], [end, 0]], total, 'discrete');
      const motion = `<animateMotion dur="${total}ms" repeatCount="indefinite" path="${d}" keyPoints="0;0;1;1" keyTimes="0;${(start / total).toFixed(5)};${(end / total).toFixed(5)};1" calcMode="linear"/>`;
      let chip = '';
      if (e.data) {
        const w = Math.round(e.data.length * 6.1 + 14);
        const left = g.pts.reduce((a, p) => a + p.x, 0) / g.pts.length > geom.width * 0.62;
        const x = left ? -15 - w : 15;
        chip = `<g class="pk-chip"><rect x="${x}" y="-8.5" width="${w}" height="17" rx="8.5"/><text x="${x + w / 2}" y="3.6">${esc(e.data)}</text></g>`;
      }
      packets += `<g opacity="0">${vis}<g><circle class="pk-halo" r="11"/><circle class="pk-dot" r="5"/>${chip}${motion}</g></g>`;
    });
  });

  // captions
  let caps = '';
  items.forEach(({ st, start }, i) => {
    if (!st.say) return;
    const until = i + 1 < items.length ? items[i + 1].start : total;
    const lines = svWrap(st.say);
    const vis = svAnim('opacity', [[0, 0], [start, 1], [until, 0]], total, 'discrete');
    caps += `<g opacity="0">${vis}${lines.map((l, k) => `<text class="sv-cap" x="${geom.width / 2}" y="${capY + 24 + k * 18}">${esc(l)}</text>`).join('')}</g>`;
  });

  const css = SVG_CSS + `.am .n-seen{fill:none;stroke:var(--c);stroke-width:1.3;opacity:0}.am .sv-cap{font:600 14px Inter,ui-sans-serif,system-ui,sans-serif;fill:var(--ink);text-anchor:middle}.am .sv-bg{fill:var(--bg)}`;
  const accent = spec.accent ? `style="--accent:${esc(spec.accent)}"` : '';
  const auto = opts.theme ? '' : ' auto';
  return `<svg xmlns="http://www.w3.org/2000/svg" class="am${auto}" data-theme="${spec.theme}" ${accent} viewBox="0 0 ${geom.width} ${H}" width="${geom.width}" height="${H}" role="img" aria-label="${esc(spec.title)}: ${esc(scene.label)}">
<title>${esc(spec.title)} - ${esc(scene.label)}</title>
<desc>${esc(scene.steps.map((s, i) => `${i + 1}. ${s.say}`).join(' '))}</desc>
<style>${css}</style>
<rect class="sv-bg" x="0" y="0" width="${geom.width}" height="${H}" rx="14"/>
${body}${packets}${caps}
</svg>
`;
}

function svMerge(list) {
  const s = list.slice().sort((a, b) => a[0] - b[0]);
  const out = [];
  s.forEach(([a, b]) => { const l = out[out.length - 1]; if (l && a <= l[1]) l[1] = Math.max(l[1], b); else out.push([a, b]); });
  return out;
}
