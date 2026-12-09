// Self-contained HTML page: stylesheet, server-rendered SVG (works without JS), spec, and the player.
import { CLIENT_JS } from './client.gen.mjs';
import { normalizeSpec } from './spec.mjs';
import { layout } from './layout.mjs';
import { drawSvg, SVG_CSS, esc } from './draw.mjs';

export const PAGE_CSS = `
*{box-sizing:border-box}html,body{margin:0;height:100%}
body{background:var(--bg);color:var(--ink);font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.am{min-height:100%;display:flex;flex-direction:column;background-color:var(--bg);background-image:radial-gradient(var(--dot) 1px,transparent 1px);background-size:18px 18px}
.am-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 26px 6px}
.am-head h1{margin:0;font-size:19px;letter-spacing:-.01em}.am-head p{margin:3px 0 0;color:var(--muted);font-size:13px}
.am-badge{font:600 10px ui-monospace,Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--accent);border:1px solid var(--accent);border-radius:99px;padding:4px 10px}
.am-headline{display:none}
.am-main{flex:1;display:flex;gap:18px;padding:8px 26px;min-height:0}
.am-canvas{flex:1;display:flex;align-items:center;justify-content:center;min-width:0}
#am-stage{width:100%}#am-stage svg{width:100%;height:auto;max-height:calc(100vh - 220px);overflow:visible}
.am-side{width:290px;flex:none;display:flex;flex-direction:column;gap:12px;padding-top:6px}
.am-tabs{display:flex;flex-wrap:wrap;gap:6px}
.am-tabs button{font:600 12px inherit;font-family:inherit;border:1px solid var(--line);background:var(--card);color:var(--muted);border-radius:99px;padding:6px 12px;cursor:pointer}
.am-tabs button.on{background:var(--accent);border-color:var(--accent);color:#fff}
.am-log{margin:0;padding:0;list-style:none;counter-reset:s;display:flex;flex-direction:column;gap:5px;overflow:auto}
.am-log li{counter-increment:s;display:flex;gap:9px;align-items:flex-start;font-size:12.5px;line-height:1.35;color:var(--muted);background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 10px;cursor:pointer;opacity:.55;transition:opacity .15s}
.am-log li::before{content:counter(s);flex:none;width:18px;height:18px;border-radius:99px;background:var(--line);color:var(--card);font:700 10px/18px ui-monospace,Menlo,monospace;text-align:center}
.am-log li.past{opacity:.8}.am-log li.on{opacity:1;color:var(--ink);border-color:var(--accent)}.am-log li.on::before{background:var(--accent)}
.am-bar{display:flex;align-items:center;gap:14px;padding:10px 26px 16px}
.am-caption{flex:1;font-size:15px;font-weight:500;min-height:22px}.am-count{font:500 11px ui-monospace,Menlo,monospace;color:var(--muted)}
.am-ctl{display:flex;gap:6px;align-items:center}.am-ctl button,.am-ctl select{font:600 12px inherit;font-family:inherit;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:8px;padding:6px 11px;cursor:pointer}
.am-edit{padding:0 26px 18px;font-size:12px;color:var(--muted)}.am-edit summary{cursor:pointer}
.am-edit textarea{width:100%;height:220px;margin-top:8px;font:12px/1.45 ui-monospace,Menlo,monospace;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:10px}
.am-edit button{margin:8px 6px 0 0;font:600 12px inherit;font-family:inherit;border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:8px;padding:6px 11px;cursor:pointer}
#am-errors{margin:8px 26px;padding:10px 12px;border-radius:10px;background:var(--red-bg);color:var(--red);font:12px/1.5 ui-monospace,Menlo,monospace;white-space:pre-wrap}
.am.bare .am-head,.am.bare .am-side,.am.bare .am-ctl,.am.bare .am-edit,.am.bare .am-count{display:none}
.am.bare #am-stage svg{max-height:calc(100vh - 96px)}.am.bare .am-main{padding-top:22px}.am.bare .am-bar{padding-bottom:20px}
.am.nofx *{transition:none!important}
.am.vertical{width:1080px;height:1920px;min-height:0;padding:70px 40px 60px;overflow:hidden}
.am.vertical .am-head,.am.vertical .am-ctl,.am.vertical .am-edit,.am.vertical .am-tabs{display:none}
.am.vertical .am-headline{display:block;font-size:64px;line-height:1.08;font-weight:800;letter-spacing:-.025em;text-align:center;padding:0 20px 30px}
.am.vertical .am-main{flex-direction:column;padding:0;gap:30px;flex:1}
.am.vertical .am-canvas{flex:none}.am.vertical .am-log{flex:1;overflow:hidden}.am.vertical .am-log li{opacity:.5}.am.vertical .am-log li.past{opacity:.75}.am.vertical .am-log li.on{opacity:1}.am.vertical #am-stage svg{max-height:none}
.am.bare.vertical .am-side{display:flex;width:auto;padding:0;flex:1;min-height:0}.am.vertical .am-log{gap:10px}.am.vertical .am-log li{font-size:25px;padding:14px 18px;border-radius:16px;gap:14px}
.am.vertical .am-log li::before{width:30px;height:30px;font-size:16px;line-height:30px}
.am.vertical .am-bar{padding:24px 20px 0}.am.vertical .am-caption{font-size:34px;line-height:1.25;font-weight:700;text-align:center}
@media(max-width:820px){.am-main{flex-direction:column}.am-side{width:auto}.am-head{flex-wrap:wrap}}
`;

const safeJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(new RegExp('[\\u2028\\u2029]', 'g'), (c) => '\\u' + c.charCodeAt(0).toString(16));

export function renderHtml(input, opts = {}) {
  const { spec, errors } = normalizeSpec(input);
  if (errors.length) throw new Error('spec has errors:\n- ' + errors.join('\n- '));
  if (opts.theme) spec.theme = opts.theme;
  if (opts.accent) spec.accent = opts.accent;
  const raw = { ...input, ...(opts.theme ? { theme: opts.theme } : {}), ...(opts.accent ? { accent: opts.accent } : {}) };
  const svg = drawSvg(spec, layout(spec));
  const accent = spec.accent ? ` style="--accent:${esc(spec.accent)}"` : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(spec.title)}</title>
<meta name="generator" content="archmotion">
<style>${SVG_CSS}${PAGE_CSS}</style></head>
<body>
<div class="am" id="am-root" data-theme="${spec.theme}"${accent}>
<header class="am-head"><div><h1 id="am-title">${esc(spec.title)}</h1><p id="am-subtitle">${esc(spec.subtitle)}</p></div><span class="am-badge" id="am-profile">${esc(spec.profile)}</span></header>
<div class="am-headline" id="am-headline">${esc(spec.headline || spec.title)}</div>
<pre id="am-errors" hidden></pre>
<main class="am-main">
<section class="am-canvas"><div id="am-stage">${svg}</div></section>
<aside class="am-side"><nav class="am-tabs" id="am-tabs"></nav><ol class="am-log" id="am-log"></ol></aside>
</main>
<footer class="am-bar"><div class="am-caption" id="am-caption"></div><span class="am-count" id="am-count"></span>
<div class="am-ctl"><button id="am-prev" title="Previous step">&larr;</button><button id="am-play">Pause</button><button id="am-next" title="Next step">&rarr;</button>
<select id="am-speed" title="Speed"><option value="0.5">0.5x</option><option value="1" selected>1x</option><option value="2">2x</option></select><button id="am-theme">Theme</button></div></footer>
<details class="am-edit"><summary>Edit spec (JSON)</summary><textarea id="am-json" spellcheck="false"></textarea><button id="am-apply">Apply</button><button id="am-copy">Copy</button></details>
</div>
<script type="application/json" id="am-spec">${safeJson(raw)}</script>
<script>${CLIENT_JS.replace(/<\/script/gi, '<\\/script')}</script>
</body></html>
`;
}

export function extractSpec(html) {
  const m = /<script type="application\/json" id="am-spec">([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error('no archmotion spec found in this file');
  return JSON.parse(m[1]);
}
