// Drone NDVI teardown · the overlay: model only (the user's call on the QuantumViz sim): the 3D machine, its callouts with
// leaders, and one bar: Play / Stop, the views, and solid / glass / cutaway. Inter, sentence case, quiet glass pills.
import {C} from './params.js';

const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};
const setText = (node, html) => {
  if (node._k !== html) {
    node._k = html;
    node.innerHTML = html;
  }
};

export const CSS = `
:root{--bg:${C.bg};--text:${C.text};--dim:${C.dim};--mute:${C.mute};--line:${C.line};--accent:${C.chart}}
html,body{margin:0;height:100%;background:var(--bg);overflow:hidden}
#app{position:fixed;inset:0;color:var(--text);font-family:Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow:hidden}
#qc{position:absolute;inset:0}
#gl{position:absolute;left:0;top:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}
#gl.drag{cursor:grabbing}
#leaders{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
#leaders path{fill:none;stroke:var(--mute);stroke-width:1}
#leaders circle{fill:var(--accent)}
.co{position:absolute;pointer-events:none;font-size:1.3rem;line-height:1.25;white-space:nowrap;text-shadow:0 0 .8rem var(--bg),0 0 .3rem var(--bg),0 0 .15rem var(--bg)}
.co b{display:block;font-weight:600;color:var(--text);letter-spacing:.01em}
.co i{display:block;font-style:normal;color:var(--dim);font-size:1.1rem}
.compact .co i{display:none}
.compact .co{font-size:1.15rem}
.tall .co{font-size:1.2rem}
#qc .bar{position:absolute;left:1.2rem;right:1.2rem;bottom:1.2rem;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;pointer-events:none}
#qc .bar>*{pointer-events:auto}
#qc .seg,#qc .btn.play{border:1px solid color-mix(in srgb,var(--text) 12%,transparent);border-radius:999px;background:color-mix(in srgb,var(--bg) 70%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
#qc .seg{display:inline-flex;gap:2px;padding:4px}
#qc .seg button,#qc .btn.play{font:500 14px/1 Inter,system-ui,-apple-system,sans-serif;letter-spacing:-.005em;text-transform:none;color:color-mix(in srgb,var(--text) 62%,transparent);padding:10px 16px;border-radius:999px;border:0;background:transparent;cursor:pointer;white-space:nowrap;transition:background .2s,color .2s}
#qc .seg button:hover,#qc .btn.play:hover{color:var(--text);background:color-mix(in srgb,var(--text) 7%,transparent)}
#qc .seg button.on{color:var(--text);background:color-mix(in srgb,var(--text) 13%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--text) 14%,transparent)}
#qc .btn.play{display:inline-flex;align-items:center;gap:9px;padding:11px 18px 11px 15px;border:1px solid color-mix(in srgb,var(--text) 12%,transparent);color:var(--text)}
#qc .btn.play::before{content:"";width:9px;height:9px;border-radius:1.5px;background:currentColor}
#qc .btn.play.paused::before{width:9px;height:11px;border-radius:0;clip-path:polygon(0 0,100% 50%,0 100%)}
#qc .seg button:focus-visible,#qc .btn.play:focus-visible{outline:2px solid color-mix(in srgb,var(--text) 45%,transparent);outline-offset:2px}
.tall #qc .seg button{padding:9px 11px}
`;

export function createUI(app) {
  const root = el('div', 'wide');
  root.id = 'qc';
  app.appendChild(root);
  const canvas = el('canvas');
  canvas.id = 'gl';
  root.appendChild(canvas);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'leaders';
  root.appendChild(svg);
  const coBox = el('div');
  root.appendChild(coBox);

  const bar = el('div', 'bar');
  const playBtn = el('button', 'btn play', 'Stop');
  playBtn.type = 'button';
  const viewSeg = el('div', 'seg');
  const VIEWS = [['overview', 'Overview'], ['airframe', 'Airframe'], ['payload', 'Payload'], ['optics', 'Optics'], ['survey', 'Survey']];
  const viewBtns = {};
  for (const [id, t] of VIEWS) {
    const b = el('button', '', t);
    b.type = 'button';
    b.dataset.view = id;
    viewSeg.appendChild(b);
    viewBtns[id] = b;
  }
  const shSeg = el('div', 'seg', '<button type="button" data-sh="solid">Solid</button><button type="button" data-sh="glass">Glass</button><button type="button" data-sh="cutaway">Cutaway</button>');
  bar.append(playBtn, viewSeg, shSeg);
  root.appendChild(bar);

  const layoutMode = (mode) => {
    root.className = mode;
  };

  // ---------------------------------------------------------------------------------------------- callouts
  const coEls = new Map();
  const getCo = (key) => {
    let e = coEls.get(key);
    if (!e) {
      e = el('div', 'co');
      coBox.appendChild(e);
      coEls.set(key, e);
    }
    return e;
  };
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  svg.appendChild(path);
  /** items: [{key, name, sub, p: {x, y, visible}}] already projected; box: the free zone [x0, x1] for labels */
  // The labels are kept steady (they flickered): each keeps its side of the screen until its point has crossed well past
  // the middle, slides to a new height instead of jumping, is re-ordered only when two points have clearly swapped, and
  // fades in and out (its leader too) instead of popping.
  const coState = new Map();   // key -> {side, ord, y, a, live, lab, x, py}
  let coLast = performance.now();
  const setCallouts = (items, box, minY, maxY, px) => {
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0, (now - coLast) / 1000));
    coLast = now;
    const cxm = (box[0] + box[1]) / 2;
    const hyst = (box[1] - box[0]) * 0.15;
    const kPos = 1 - Math.exp(-dt / 0.12);
    const kFade = 1 - Math.exp(-dt / 0.18);
    for (const st of coState.values()) st.live = false;
    const groups = {L: [], R: []};
    for (const it of items) {
      if (!it.p.visible) continue;
      let st = coState.get(it.key);
      if (!st) {
        st = {side: it.p.x < cxm ? 'L' : 'R', ord: it.p.y, y: null, a: 0};
        coState.set(it.key, st);
      }
      // a label never jumps sides: if its point stays well over on the other half for 0.8 s, it fades out, moves while
      // invisible, and fades back in there
      const want = st.side === 'L' ? (it.p.x > cxm + hyst ? 'R' : 'L') : (it.p.x < cxm - hyst ? 'L' : 'R');
      st.wait = want !== st.side ? (st.wait || 0) + dt : 0;
      if (st.wait > 0.8) st.moving = true;
      if (st.moving && st.a < 0.04) { st.side = want; st.moving = false; st.wait = 0; st.y = null; }
      if (Math.abs(it.p.y - st.ord) > px * 2.5) st.ord = it.p.y;
      st.live = true;
      st.lab = `<b>${it.name}</b>${it.sub ? `<i>${it.sub}</i>` : ''}`;
      st.x = it.p.x;
      st.py = it.p.y;
      it.st = st;
      groups[st.side].push(it);
    }
    for (const sd of ['L', 'R']) {
      const g = groups[sd].sort((a, b) => a.st.ord - b.st.ord);
      const gap = px * 3.9;
      let y = -1e9;
      for (const it of g) {
        y = Math.max(it.p.y - px * 1.0, y + gap, minY);
        it.ly = y;
      }
      let over = (g.length ? g[g.length - 1].ly : 0) - maxY;
      for (let i = g.length - 1; i >= 0 && over > 0; i--) {
        g[i].ly -= over;
        if (i > 0 && g[i].ly - g[i - 1].ly < gap) over = gap - (g[i].ly - g[i - 1].ly);
        else over = 0;
      }
      for (const it of g) it.st.y = it.st.y == null ? it.ly : it.st.y + (it.ly - it.st.y) * kPos;
    }
    let html = '';
    for (const [key, st] of coState) {
      st.a += ((st.live && !st.moving ? 1 : 0) - st.a) * kFade;
      const e = getCo(key);
      if (st.a < 0.01 && !st.live) {
        if (e.style.display !== 'none') e.style.display = 'none';
        coState.delete(key);
        continue;
      }
      if (e._k !== st.lab || e._px !== px) {
        e._k = st.lab;
        e._px = px;
        e.innerHTML = st.lab;
        e.style.display = '';
        e._w = e.offsetWidth || px * 16;
      }
      if (e.style.display === 'none') e.style.display = '';
      const sd = st.side;
      const wlab = e._w;
      const lx = sd === 'L' ? box[0] : box[1] - wlab;
      e.style.left = `${lx.toFixed(1)}px`;
      e.style.top = `${st.y.toFixed(1)}px`;
      e.style.textAlign = sd === 'L' ? 'left' : 'right';
      e.style.opacity = st.a.toFixed(3);
      const ex = sd === 'L' ? box[0] + wlab + px * 0.6 : box[1] - wlab - px * 0.6;
      const ey = st.y + px * 1.0;
      html += `<g opacity="${st.a.toFixed(3)}"><path d="M${ex.toFixed(1)} ${ey.toFixed(1)} L${(ex + (sd === 'L' ? px * 1.2 : -px * 1.2)).toFixed(1)} ${ey.toFixed(1)} L${st.x.toFixed(1)} ${st.py.toFixed(1)}"/><circle cx="${st.x.toFixed(1)}" cy="${st.py.toFixed(1)}" r="${(px * 0.28).toFixed(1)}"/></g>`;
    }
    if (path._k !== html) {
      path._k = html;
      path.innerHTML = html;
    }
    for (const [k, e] of coEls) if (!coState.has(k) && e.style.display !== 'none') e.style.display = 'none';
  };

  const update = (ctx) => {
    setText(playBtn, ctx.paused ? 'Play' : 'Stop');
    playBtn.classList.toggle('paused', !!ctx.paused);
    for (const [id, b] of Object.entries(viewBtns)) b.classList.toggle('on', ctx.view === id);
    shSeg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.sh === ctx.shell));
  };
  return {root, canvas, svg, bar, playBtn, viewBtns, shSeg, update, setCallouts, layoutMode};
}
