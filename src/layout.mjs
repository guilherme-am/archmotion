// Deterministic layout: lanes stacked top to bottom, nodes spread across columns,
// edges routed orthogonally through the channels between lanes.

export const G = {
  nodeW: 188, nodeH: 58, gapX: 52, marginX: 30, marginY: 26,
  laneTop: 30, lanePadB: 18, chanBase: 48, slot: 15, laneInset: 8,
};

export function roundedPath(pts, r = 9) {
  if (pts.length < 2) return '';
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1];
    const l1 = Math.hypot(p1.x - p0.x, p1.y - p0.y), l2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const a = { x: p1.x - ((p1.x - p0.x) / l1) * rr, y: p1.y - ((p1.y - p0.y) / l1) * rr };
    const b = { x: p1.x + ((p2.x - p1.x) / l2) * rr, y: p1.y + ((p2.y - p1.y) / l2) * rr };
    d += ` L${a.x} ${a.y} Q${p1.x} ${p1.y} ${b.x} ${b.y}`;
  }
  const last = pts[pts.length - 1];
  return d + ` L${last.x} ${last.y}`;
}

function simplify(pts) {
  const out = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (q && Math.abs(q.x - p.x) < 0.01 && Math.abs(q.y - p.y) < 0.01) continue;
    out.push(p);
  }
  for (let i = out.length - 2; i > 0; i--) {
    const a = out[i - 1], b = out[i], c = out[i + 1];
    if ((Math.abs(a.x - b.x) < 0.01 && Math.abs(b.x - c.x) < 0.01) || (Math.abs(a.y - b.y) < 0.01 && Math.abs(b.y - c.y) < 0.01)) out.splice(i, 1);
  }
  return out;
}

export function layout(spec) {
  const { nodeW, nodeH, gapX, marginX, marginY, laneTop, lanePadB, chanBase, slot, laneInset } = G;
  const lanes = spec.lanes;
  const nodeLane = {}, col = {};
  lanes.forEach((l, li) => l.nodes.forEach((n) => { nodeLane[n.id] = li; }));

  // columns
  let maxCol = Math.max(...lanes.map((l) => l.nodes.length)) - 1;
  lanes.forEach((l) => l.nodes.forEach((n) => { if (n.col != null) maxCol = Math.max(maxCol, n.col); }));
  const C = maxCol + 1;
  lanes.forEach((l) => {
    const explicit = l.nodes.some((n) => n.col != null);
    if (!explicit) {
      const off = (C - l.nodes.length) / 2;
      l.nodes.forEach((n, i) => { col[n.id] = off + i; });
    } else {
      const used = new Set(l.nodes.filter((n) => n.col != null).map((n) => n.col));
      let next = 0;
      l.nodes.forEach((n) => {
        if (n.col != null) { col[n.id] = n.col; return; }
        while (used.has(next)) next++;
        col[n.id] = next; used.add(next);
      });
    }
  });
  // classify edges and assign channel slots
  const info = spec.edges.map((e) => {
    const a = nodeLane[e.from], b = nodeLane[e.to];
    let type, ch;
    if (e.from === e.to) { type = 'self'; ch = a - 1; }
    else if (a < b) { type = 'down'; ch = a; }
    else if (a > b) { type = 'up'; ch = a - 1; }
    else {
      const ca = col[e.from], cb = col[e.to];
      const between = lanes[a].nodes.some((n) => n.id !== e.from && n.id !== e.to && col[n.id] > Math.min(ca, cb) && col[n.id] < Math.max(ca, cb));
      type = between || Math.abs(ca - cb) < 0.01 ? 'arc' : 'side';
      ch = a - 1;
    }
    return { e, type, ch, a, b };
  });
  // column pitch: wide enough that labels on side edges fit between neighbouring nodes
  let colW = nodeW + gapX;
  info.forEach((i) => {
    if (i.type !== 'side' || !i.e.label) return;
    const d = Math.abs(col[i.e.from] - col[i.e.to]);
    colW = Math.max(colW, (i.e.label.length * 6.2 + 14 + 26 + nodeW) / d);
  });
  const width = marginX * 2 + (C - 1) * colW + nodeW;
  const cx = (id) => marginX + nodeW / 2 + col[id] * colW;
  const slots = {};
  info.forEach((i) => {
    if (i.type === 'side') return;
    i.slot = slots[i.ch] = (slots[i.ch] ?? -1) + 1;
  });
  const chanH = (ch) => {
    const n = (slots[ch] ?? -1) + 1;
    if (ch === -1) return n ? chanBase / 2 + (n - 1) * slot + 18 : 0;
    return Math.max(chanBase, 26 + n * slot);
  };

  // lane rects
  const laneH = laneTop + nodeH + lanePadB;
  let y = marginY + chanH(-1);
  const laneRects = lanes.map((l, li) => {
    const r = { id: l.id, x: laneInset / 2, y, w: width - laneInset, h: laneH };
    y += laneH + chanH(li);
    return r;
  });
  const height = y - chanH(lanes.length - 1) + marginY;
  const nodes = {};
  lanes.forEach((l, li) => l.nodes.forEach((n) => {
    nodes[n.id] = { id: n.id, x: cx(n.id) - nodeW / 2, y: laneRects[li].y + laneTop, w: nodeW, h: nodeH, cx: cx(n.id), cy: laneRects[li].y + laneTop + nodeH / 2, lane: li };
  }));

  // ports
  const side = (i) => {
    switch (i.type) {
      case 'down': return ['bottom', 'top'];
      case 'up': return ['top', 'bottom'];
      case 'arc': case 'self': return ['top', 'top'];
      default: return nodes[i.e.from].cx < nodes[i.e.to].cx ? ['right', 'left'] : ['left', 'right'];
    }
  };
  const ports = {};
  info.forEach((i, idx) => {
    const [ss, ts] = side(i);
    i.ss = ss; i.ts = ts;
    if (i.type === 'self') return;
    (ports[`${i.e.from}:${ss}`] ||= []).push({ idx, end: 's', other: i.e.to });
    (ports[`${i.e.to}:${ts}`] ||= []).push({ idx, end: 't', other: i.e.from });
  });
  Object.entries(ports).forEach(([key, list]) => {
    const [id, sd] = key.split(':');
    const horiz = sd === 'top' || sd === 'bottom';
    list.sort((p, q) => horiz ? nodes[p.other].cx - nodes[q.other].cx || p.idx - q.idx : nodes[p.other].cy - nodes[q.other].cy || p.idx - q.idx);
    const k = list.length;
    const step = horiz ? Math.min(26, (nodeW - 44) / Math.max(k, 1)) : Math.min(14, (nodeH - 22) / Math.max(k, 1));
    list.forEach((p, i) => { info[p.idx][p.end + 'off'] = k === 1 ? 0 : (i - (k - 1) / 2) * step; });
  });
  const port = (id, sd, off) => {
    const n = nodes[id];
    if (sd === 'top') return { x: n.cx + off, y: n.y };
    if (sd === 'bottom') return { x: n.cx + off, y: n.y + n.h };
    if (sd === 'left') return { x: n.x, y: n.cy + off };
    return { x: n.x + n.w, y: n.cy + off };
  };

  const edges = {};
  info.forEach((i) => {
    const { e } = i;
    let S = port(e.from, i.ss, i.soff || 0), T = port(e.to, i.ts, i.toff || 0), pts;
    if (i.type === 'self') {
      const n = nodes[e.from];
      S = { x: n.cx + 30, y: n.y }; T = { x: n.cx + 70, y: n.y };
      const ry = n.y - 12 - (i.slot || 0) * slot;
      pts = [S, { x: S.x, y: ry }, { x: T.x, y: ry }, T];
    } else if (i.type === 'down') {
      const ry = laneRects[i.a].y + laneH + 14 + i.slot * slot;
      pts = [S, { x: S.x, y: ry }, { x: T.x, y: ry }, T];
    } else if (i.type === 'up' || i.type === 'arc') {
      const ry = laneRects[i.a].y - 14 - i.slot * slot;
      pts = [S, { x: S.x, y: ry }, { x: T.x, y: ry }, T];
    } else if (Math.abs(S.y - T.y) < 0.5) {
      pts = [S, T];
    } else {
      const mx = (S.x + T.x) / 2;
      pts = [S, { x: mx, y: S.y }, { x: mx, y: T.y }, T];
    }
    pts = simplify(pts);
    let len = 0, best = null;
    for (let k = 0; k < pts.length - 1; k++) {
      const l = Math.hypot(pts[k + 1].x - pts[k].x, pts[k + 1].y - pts[k].y);
      len += l;
      const horizontal = Math.abs(pts[k + 1].y - pts[k].y) < 0.5;
      const score = l + (horizontal ? 1000 : 0);
      if (!best || score > best.score) best = { score, a: pts[k], b: pts[k + 1] };
    }
    const mid = { x: (best.a.x + best.b.x) / 2, y: (best.a.y + best.b.y) / 2 };
    const label = e.label || '';
    const cw = label ? Math.round(label.length * 6.2 + 14) : 0;
    edges[e.id] = { id: e.id, from: e.from, to: e.to, pts, d: roundedPath(pts), len, type: i.type, chip: label ? { x: mid.x - cw / 2, y: mid.y - 8, w: cw, h: 16, cx: mid.x, cy: mid.y } : null };
  });

  return { width, height, lanes: laneRects, nodes, edges, cols: C };
}

// --- geometry lint ---------------------------------------------------------
export function geometryWarnings(spec, geom) {
  const out = [];
  const hit = (a, b, r) => {
    const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
    const pad = 3;
    return x2 > r.x + pad && x1 < r.x + r.w - pad && y2 > r.y + pad && y1 < r.y + r.h - pad;
  };
  Object.values(geom.edges).forEach((ed) => {
    Object.values(geom.nodes).forEach((n) => {
      if (n.id === ed.from || n.id === ed.to) return;
      for (let k = 0; k < ed.pts.length - 1; k++) {
        if (hit(ed.pts[k], ed.pts[k + 1], n)) { out.push(`edge "${ed.id}" passes through node "${n.id}": move a node with "col" or add an intermediate lane`); return; }
      }
    });
    if (ed.chip) {
      Object.values(geom.nodes).forEach((n) => {
        if (ed.chip.x < n.x + n.w && ed.chip.x + ed.chip.w > n.x && ed.chip.y < n.y + n.h && ed.chip.y + ed.chip.h > n.y) out.push(`label of edge "${ed.id}" overlaps node "${n.id}": shorten the label or widen the gap`);
      });
    }
  });
  const chips = Object.values(geom.edges).filter((e) => e.chip);
  for (let i = 0; i < chips.length; i++) for (let j = i + 1; j < chips.length; j++) {
    const a = chips[i].chip, b = chips[j].chip;
    if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) out.push(`labels of edges "${chips[i].id}" and "${chips[j].id}" overlap: shorten one or route them through different lanes`);
  }
  return out;
}
