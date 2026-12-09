// SVG drawing for the static layer (lanes, edges, nodes) plus the shared stylesheet.
import { ICONS } from './icons.mjs';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const SVG_CSS = `
.am{--bg:#f4f5f9;--dot:#d6d9e4;--ink:#161b2e;--muted:#667089;--card:#fff;--line:#c5cbda;--accent:#3b6cf6;--glow:rgba(59,108,246,.28);
--blue:#3b6cf6;--blue-bg:#eaf0ff;--green:#16a34a;--green-bg:#e8f8ee;--purple:#7c3aed;--purple-bg:#f2ecff;--orange:#e8710a;--orange-bg:#fff2e2;--red:#e5484d;--red-bg:#ffecec;--teal:#0d9488;--teal-bg:#e3faf6;--gray:#64748b;--gray-bg:#eef1f6;--ok:#22c55e;--warn:#f59e0b;--err:#ef4444;
font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.am[data-theme=dark]{--bg:#0f1320;--dot:#222a3e;--ink:#e8ecf7;--muted:#8d97b3;--card:#1a2033;--line:#3a4462;--accent:#6b93ff;--glow:rgba(107,147,255,.35);
--blue:#6b93ff;--blue-bg:#1b2750;--green:#3dd68c;--green-bg:#143325;--purple:#a78bfa;--purple-bg:#2a2150;--orange:#fb9a3c;--orange-bg:#3a2713;--red:#ff7a7f;--red-bg:#3b1b1f;--teal:#2dd4bf;--teal-bg:#10312d;--gray:#9aa6c0;--gray-bg:#1d2438}
@media (prefers-color-scheme:dark){.am.auto{--bg:#0f1320;--dot:#222a3e;--ink:#e8ecf7;--muted:#8d97b3;--card:#1a2033;--line:#3a4462;--accent:#6b93ff;--glow:rgba(107,147,255,.35);--blue:#6b93ff;--blue-bg:#1b2750;--green:#3dd68c;--green-bg:#143325;--purple:#a78bfa;--purple-bg:#2a2150;--orange:#fb9a3c;--orange-bg:#3a2713;--red:#ff7a7f;--red-bg:#3b1b1f;--teal:#2dd4bf;--teal-bg:#10312d;--gray:#9aa6c0;--gray-bg:#1d2438}}
.am .t-blue{--c:var(--blue);--cb:var(--blue-bg)}.am .t-green{--c:var(--green);--cb:var(--green-bg)}.am .t-purple{--c:var(--purple);--cb:var(--purple-bg)}
.am .t-orange{--c:var(--orange);--cb:var(--orange-bg)}.am .t-red{--c:var(--red);--cb:var(--red-bg)}.am .t-teal{--c:var(--teal);--cb:var(--teal-bg)}.am .t-gray{--c:var(--gray);--cb:var(--gray-bg)}
.am .lane-bg{fill:var(--cb);fill-opacity:.55;stroke:var(--c);stroke-opacity:.22;stroke-width:1}
.am .lane-label{font:600 9.5px ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.14em;fill:var(--c);opacity:.85}
.am .e-base{fill:none;stroke:var(--line);stroke-width:1.5}.am .e-hot{fill:none;stroke:var(--accent);stroke-width:2.4;stroke-linecap:round;opacity:0}
.am .edge.on .e-hot{opacity:1}.am .edge.done .e-hot{opacity:.42;marker-end:url(#am-ah-hot)}.am .edge.bi .e-base{marker-start:url(#am-ah)}.am .e-base{marker-end:url(#am-ah)}
.am .edge.done.bi .e-hot{marker-start:url(#am-ah-hot)}
.am .chip rect{fill:var(--card);stroke:var(--line);stroke-width:1}.am .chip text{font:500 9.5px ui-monospace,SFMono-Regular,Menlo,monospace;fill:var(--muted);text-anchor:middle}
.am .chip.on rect{stroke:var(--accent)}.am .chip.on text{fill:var(--accent)}
.am .n-card{fill:var(--card);stroke:var(--line);stroke-width:1;filter:url(#am-sh)}.am .n-ring{fill:none;stroke:var(--accent);stroke-width:2.2;opacity:0}
.am .node.seen .n-card{stroke:var(--c)}.am .node.on .n-ring{opacity:1;filter:url(#am-glow)}.am .node.lit .n-ring{opacity:.8}
.am .n-ibg{fill:var(--cb)}.am .n-icon{fill:none;stroke:var(--c);stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.am .n-label{font:600 12.5px Inter,ui-sans-serif,system-ui,sans-serif;fill:var(--ink)}.am .n-sub{font:500 9.5px ui-monospace,SFMono-Regular,Menlo,monospace;fill:var(--muted)}
.am .n-metric{font:500 8.5px ui-monospace,SFMono-Regular,Menlo,monospace;fill:var(--muted);text-anchor:end}
.am .st-ok{fill:var(--ok)}.am .st-warn{fill:var(--warn)}.am .st-err{fill:var(--err)}
.am .pk-halo{fill:var(--accent);opacity:.25}.am .pk-dot{fill:var(--accent)}.am .pk-chip rect{fill:var(--accent)}.am .pk-chip text{font:600 9.5px ui-monospace,SFMono-Regular,Menlo,monospace;fill:#fff;text-anchor:middle}
`;

export function defs() {
  return `<defs>
<marker id="am-ah" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1.5 8.5 5 1 8.5z" fill="var(--line)"/></marker>
<marker id="am-ah-hot" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1.5 8.5 5 1 8.5z" fill="var(--accent)"/></marker>
<filter id="am-sh" x="-10%" y="-20%" width="120%" height="150%"><feDropShadow dx="0" dy="1" stdDeviation="1.6" flood-color="#1b2540" flood-opacity=".10"/></filter>
<filter id="am-glow" x="-20%" y="-30%" width="140%" height="160%"><feDropShadow dx="0" dy="0" stdDeviation="3.2" flood-color="var(--accent)" flood-opacity=".55"/></filter>
</defs>`;
}

export function drawBody(spec, geom) {
  let s = defs();
  spec.lanes.forEach((l, i) => {
    const r = geom.lanes[i];
    s += `<g class="lane t-${l.tone}"><rect class="lane-bg" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="14"/><text class="lane-label" x="${r.x + 16}" y="${r.y + 19}">${esc(l.label.toUpperCase())}</text></g>`;
  });
  spec.edges.forEach((e) => {
    const g = geom.edges[e.id];
    s += `<g class="edge${e.bi ? ' bi' : ''}" id="e-${esc(e.id)}"><path class="e-base" d="${g.d}"/><path class="e-hot" d="${g.d}"/></g>`;
  });
  spec.edges.forEach((e) => {
    const g = geom.edges[e.id];
    if (!g.chip) return;
    s += `<g class="chip" id="c-${esc(e.id)}"><rect x="${g.chip.x}" y="${g.chip.y}" width="${g.chip.w}" height="${g.chip.h}" rx="8"/><text x="${g.chip.cx}" y="${g.chip.cy + 3.4}">${esc(e.label)}</text></g>`;
  });
  spec.lanes.forEach((l) => l.nodes.forEach((n) => {
    const p = geom.nodes[n.id];
    s += `<g class="node t-${n.tone}" id="n-${esc(n.id)}">`
      + `<rect class="n-card" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="11"/><rect class="n-ring" x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="11"/>`
      + `<rect class="n-ibg" x="${p.x + 11}" y="${p.y + 14}" width="30" height="30" rx="8"/>`
      + `<g class="n-icon" transform="translate(${p.x + 18} ${p.y + 21})">${ICONS[n.icon] || ICONS.box}</g>`
      + `<text class="n-label" x="${p.x + 50}" y="${p.y + (n.sub ? 26 : 34)}">${esc(n.label)}</text>`
      + (n.sub ? `<text class="n-sub" x="${p.x + 50}" y="${p.y + 42}">${esc(n.sub)}</text>` : '')
      + (n.status ? `<circle class="st-${n.status}" cx="${p.x + p.w - 13}" cy="${p.y + 13}" r="3.6"/>` : '')
      + (n.metric ? `<text class="n-metric" id="m-${esc(n.id)}" x="${p.x + p.w - 10}" y="${p.y + p.h - 9}">${esc(n.metric)}</text>` : '')
      + `</g>`;
  }));
  s += '<g id="am-pk"></g>';
  return s;
}

export function drawSvg(spec, geom, attrs = '') {
  return `<svg class="am-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${geom.width} ${geom.height}" role="img" aria-label="${esc(spec.title)}" ${attrs}>${drawBody(spec, geom)}</svg>`;
}
