// Browser runtime. Concatenated after icons, profiles, spec, layout and draw (see scripts/build.mjs).
// Everything is a pure function of (scene, time), so live playback, seeking and video capture share one code path.
function amBoot() {
  const $ = (s, r) => (r || document).querySelector(s);
  const root = $('#am-root');
  const q = new URLSearchParams(location.search);
  const state = { scene: 0, t: 0, playing: q.get('autoplay') !== '0', speed: Number(q.get('speed')) || 1, tour: true };
  let spec, geom, tls = [];

  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const HOLD = 420;

  function timeline(scene) {
    let t = 0;
    const items = scene.steps.map((st, i) => {
      const dur = st.ms || (st.edges.length ? spec.speed : 1500);
      const it = { i, start: t, dur };
      t += dur + HOLD;
      return it;
    });
    return { items, total: t + 800 };
  }

  function showErrors(errs) {
    const box = $('#am-errors');
    box.hidden = !errs.length;
    box.textContent = errs.join('\n');
  }

  function load(raw, keepScene) {
    const r = normalizeSpec(raw);
    showErrors(r.errors);
    if (r.errors.length) return false;
    spec = r.spec;
    geom = layout(spec);
    $('#am-stage').innerHTML = drawSvg(spec, geom);
    root.dataset.theme = q.get('theme') || spec.theme;
    if (spec.accent) root.style.setProperty('--accent', spec.accent);
    $('#am-title').textContent = spec.title;
    $('#am-subtitle').textContent = spec.subtitle;
    $('#am-headline').textContent = spec.headline || spec.title;
    $('#am-profile').textContent = spec.profile;
    document.title = spec.title;
    tls = spec.scenes.map(timeline);
    const tabs = $('#am-tabs');
    tabs.innerHTML = '';
    spec.scenes.forEach((s, i) => {
      const b = document.createElement('button');
      b.textContent = s.label;
      b.dataset.i = i;
      b.onclick = () => { setScene(i); state.playing = true; syncPlay(); };
      tabs.appendChild(b);
    });
    if (!keepScene) state.scene = Math.min(Number(q.get('scene')) || 0, spec.scenes.length - 1);
    state.scene = Math.min(state.scene, spec.scenes.length - 1);
    setScene(state.scene);
    return true;
  }

  function setScene(i) {
    state.scene = i;
    state.t = 0;
    [...$('#am-tabs').children].forEach((b, k) => b.classList.toggle('on', k === i));
    const log = $('#am-log');
    log.innerHTML = '';
    spec.scenes[i].steps.forEach((st, k) => {
      const li = document.createElement('li');
      li.textContent = st.say || (st.edges[0] ? st.edges[0].edge : '...');
      li.onclick = () => { state.t = tls[i].items[k].start; state.playing = false; syncPlay(); draw(); };
      log.appendChild(li);
    });
    draw();
  }

  function jitter(text, t, seed) {
    const m = /\d[\d,]*(\.\d+)?/.exec(text);
    if (!m) return text;
    const raw = m[0], dec = (m[1] || '').length - (m[1] ? 1 : 0), commas = raw.includes(',');
    const v = parseFloat(raw.replace(/,/g, ''));
    const nv = v * (1 + 0.018 * Math.sin(t / 650 + seed * 1.7) + 0.01 * Math.sin(t / 230 + seed));
    let out = nv.toFixed(dec);
    if (commas) out = Number(out).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    return text.replace(raw, out);
  }

  function draw() {
    const scene = spec.scenes[state.scene], tl = tls[state.scene], t = state.t;
    const svg = $('#am-stage svg');
    svg.querySelectorAll('.node').forEach((n) => n.classList.remove('on', 'seen', 'lit'));
    svg.querySelectorAll('.edge').forEach((n) => { n.classList.remove('on', 'done'); const h = n.querySelector('.e-hot'); h.style.strokeDasharray = ''; h.style.strokeDashoffset = ''; });
    svg.querySelectorAll('.chip').forEach((n) => n.classList.remove('on'));
    const pk = $('#am-pk');
    let packets = '';
    let current = -1;
    tl.items.forEach((it) => {
      const st = scene.steps[it.i];
      if (t < it.start) return;
      current = it.i;
      const end = it.start + it.dur;
      const p = t >= end ? 1 : (t - it.start) / it.dur;
      st.edges.forEach((e) => {
        const ge = geom.edges[e.edge], el = $('#e-' + CSS.escape(e.edge), svg), hot = el.querySelector('.e-hot');
        const to = e.back ? ge.from : ge.to, from = e.back ? ge.to : ge.from;
        $('#n-' + CSS.escape(from), svg).classList.add('seen');
        if (t >= end) {
          el.classList.add('done');
          $('#n-' + CSS.escape(to), svg).classList.add('seen');
          if (t < end + HOLD + 200) $('#n-' + CSS.escape(to), svg).classList.add('on');
          return;
        }
        const L = ge.len, ep = ease(p);
        el.classList.add('on');
        const c = $('#c-' + CSS.escape(e.edge), svg);
        if (c) c.classList.add('on');
        hot.style.strokeDasharray = `${L * ep} ${L + 40}`;
        hot.style.strokeDashoffset = e.back ? `${-(L * (1 - ep))}` : '0';
        const base = el.querySelector('.e-base');
        const pt = base.getPointAtLength(e.back ? L * (1 - ep) : L * ep);
        $('#n-' + CSS.escape(from), svg).classList.add('on');
        packets += `<g><circle class="pk-halo" cx="${pt.x}" cy="${pt.y}" r="11"/><circle class="pk-dot" cx="${pt.x}" cy="${pt.y}" r="5"/></g>`;
        if (e.data) {
          const w = Math.round(e.data.length * 6.1 + 14);
          const left = ge.pts.reduce((a, p) => a + p.x, 0) / ge.pts.length > geom.width * 0.62;
          const x = left ? pt.x - 15 - w : pt.x + 15;
          packets += `<g class="pk-chip"><rect x="${x}" y="${pt.y - 8.5}" width="${w}" height="17" rx="8.5"/><text x="${x + w / 2}" y="${pt.y + 3.6}">${esc(e.data)}</text></g>`;
        }
      });
      if (t < end + HOLD) st.light.forEach((id) => $('#n-' + CSS.escape(id), svg).classList.add('lit'));
      st.light.forEach((id) => { if (t >= end) $('#n-' + CSS.escape(id), svg).classList.add('seen'); });
    });
    pk.innerHTML = packets;
    spec.lanes.forEach((l) => l.nodes.forEach((n) => { if (n.metric) { const m = $('#m-' + CSS.escape(n.id), svg); if (m) m.textContent = jitter(n.metric, t, n.id.length); } }));
    const cap = current >= 0 && scene.steps[current].say ? scene.steps[current].say : scene.caption;
    $('#am-caption').textContent = cap || '';
    $('#am-count').textContent = current >= 0 ? `${current + 1}/${scene.steps.length}` : `0/${scene.steps.length}`;
    [...$('#am-log').children].forEach((li, k) => li.classList.toggle('on', k === current));
    [...$('#am-log').children].forEach((li, k) => li.classList.toggle('past', k < current));
  }

  let last = 0;
  function frame(ts) {
    const dt = Math.min(64, ts - last || 16);
    last = ts;
    if (state.playing && spec) {
      state.t += dt * state.speed;
      if (state.t >= tls[state.scene].total) {
        if (state.tour && spec.scenes.length > 1) setScene((state.scene + 1) % spec.scenes.length);
        else { state.t = 0; }
      }
      draw();
    }
    requestAnimationFrame(frame);
  }

  function syncPlay() { $('#am-play').textContent = state.playing ? 'Pause' : 'Play'; }
  function stepBy(d) {
    const items = tls[state.scene].items;
    let k = items.findIndex((it) => it.start > state.t + 1);
    if (d < 0) { k = (k === -1 ? items.length : k) - 2; }
    k = Math.max(0, Math.min(items.length - 1, k === -1 ? items.length - 1 : k));
    state.t = items[k].start; state.playing = false; syncPlay(); draw();
  }

  $('#am-play').onclick = () => { state.playing = !state.playing; syncPlay(); };
  $('#am-prev').onclick = () => stepBy(-1);
  $('#am-next').onclick = () => stepBy(1);
  $('#am-speed').onchange = (e) => { state.speed = Number(e.target.value); };
  $('#am-theme').onclick = () => { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; };
  $('#am-apply').onclick = () => { try { load(JSON.parse($('#am-json').value), true); } catch (err) { showErrors([String(err.message)]); } };
  $('#am-copy').onclick = () => { navigator.clipboard && navigator.clipboard.writeText($('#am-json').value); };
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'TEXTAREA') return;
    if (e.key === ' ') { e.preventDefault(); $('#am-play').click(); }
    if (e.key === 'ArrowRight') stepBy(1);
    if (e.key === 'ArrowLeft') stepBy(-1);
  });

  const raw = JSON.parse($('#am-spec').textContent);
  $('#am-json').value = JSON.stringify(raw, null, 2);
  if (q.get('chrome') === '0') root.classList.add('bare');
  if (q.get('stage') === 'vertical') root.classList.add('vertical');
  if (q.get('fx') === '0') root.classList.add('nofx');
  load(raw);
  syncPlay();
  window.archmotion = {
    scenes: () => spec.scenes.length,
    duration: (i) => tls[i].total,
    seek: (i, t) => { state.playing = false; if (i !== state.scene) setScene(i); state.t = t; draw(); },
    spec: () => spec,
  };
  requestAnimationFrame(frame);
}
amBoot();
