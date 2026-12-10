// Quantum-computer teardown · the console: panels, charts and callouts, all drawn from the frame's state (kin.at) and
// nothing else. CSS custom properties carry the theme, so the page, the charts and the 3D agree.
import {CH, LAUNCH, RO, assigned, env, profile, roPoint, SHOTS} from './kin.js';
import {LINES, QB, SEQ, SOURCES, STAGES, S_TOTAL, THEMES, WARP} from './params.js';

const setText = (node, key, html) => {
  if (node._k !== html) {
    node._k = html;
    node.innerHTML = html;
  }
};
const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};
const fmt = (n, d = 0) => Number(n).toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});
const sup = (x) => {
  const e = Math.floor(Math.log10(x));
  const m = x / 10 ** e;
  return `${m.toFixed(1)} × 10<sup>${e}</sup>`;
};

export const CSS_BASE = `
:root{--bg:#000;--text:#f3efe6;--dim:rgba(243,239,230,.66);--mute:rgba(243,239,230,.4);--line:rgba(243,239,230,.16);--panel:rgba(8,7,6,.72);--accent:#ffb347;--gold:#e5b556;--copper:#cc7e3e;--steel:#779cb3;--good:#8fd0a0}
html,body{margin:0;height:100%;background:var(--bg);overflow:hidden}
#app{position:fixed;inset:0;color:var(--text);font-family:Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow:hidden}
#qc{position:absolute;inset:0}
#gl{position:absolute;left:0;top:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}
#gl.drag{cursor:grabbing}
#leaders{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
#leaders path{fill:none;stroke:var(--mute);stroke-width:1}
#leaders circle{fill:var(--accent)}
.co{position:absolute;pointer-events:none;font-size:1.3rem;line-height:1.25;white-space:nowrap;text-shadow:0 0 .8rem var(--bg),0 0 .3rem var(--bg)}
.co b{display:block;font-weight:600;color:var(--text);letter-spacing:.01em}
.co i{display:block;font-style:normal;color:var(--dim);font-size:1.1rem}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:.8rem;padding:1rem 1.2rem 1.1rem;-webkit-backdrop-filter:blur(1rem);backdrop-filter:blur(1rem);pointer-events:auto;min-width:0}
.panel h3{margin:0 0 .8rem;font:600 1.05rem 'JetBrains Mono',monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--dim);display:flex;justify-content:space-between;gap:1rem;align-items:baseline}
.panel h3 em{font-style:normal;color:var(--mute);font-weight:400;letter-spacing:.05em;text-transform:none}
.mono{font-family:'JetBrains Mono',monospace}
canvas.ch{display:block;width:100%}
.ttl{pointer-events:none;max-width:60rem}
.ttl h1{margin:0;font:600 2.3rem/1.1 Inter,sans-serif;letter-spacing:-.01em}
.ttl h1 span{color:var(--accent)}
.ttl p{margin:.5rem 0 0;font-size:1.25rem;color:var(--dim);line-height:1.4}
.ctl{display:flex;gap:.8rem;align-items:center;pointer-events:auto}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:99px;overflow:hidden;background:var(--panel);-webkit-backdrop-filter:blur(1rem);backdrop-filter:blur(1rem)}
.seg button,.btn{font:600 1.1rem 'JetBrains Mono',monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--dim);background:transparent;border:0;padding:.75rem 1.2rem;cursor:pointer;white-space:nowrap}
.btn{border:1px solid var(--line);border-radius:99px;background:var(--panel);-webkit-backdrop-filter:blur(1rem);backdrop-filter:blur(1rem)}
.seg button:hover,.btn:hover{color:var(--text)}
.seg button.on{color:var(--bg);background:var(--text)}
.btn.on{color:var(--bg);background:var(--accent);border-color:var(--accent)}
.chip{display:inline-flex;gap:.7rem;align-items:center;font:600 1.05rem 'JetBrains Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--text);border:1px solid var(--line);border-radius:99px;padding:.7rem 1.2rem;background:var(--panel);cursor:pointer}
.chip i{width:.7rem;height:.7rem;border-radius:50%;background:#e0452c;display:block}
.chip.on i{animation:bl 1.2s steps(2) infinite}
@keyframes bl{50%{opacity:.2}}
.col{position:absolute;top:8.4rem;bottom:8.2rem;display:flex;flex-direction:column;gap:.9rem;pointer-events:none;overflow:hidden}
.wide .col.l{left:1.6rem;width:31rem}
.wide .col.r{right:1.6rem;width:34.5rem}
.wide .top,.compact .top{position:absolute;left:1.6rem;right:1.6rem;top:1.3rem;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none}
.col .panel{flex:0 0 auto}
.col .grow{flex:1 1 auto;min-height:0}
.stages{display:grid;gap:.45rem}
.stg{display:grid;grid-template-columns:1rem 1fr auto;gap:.8rem;align-items:center;font-size:1.25rem;color:var(--dim);padding:.15rem 0}
.stg i{width:.8rem;height:.8rem;border-radius:50%;border:1px solid var(--mute)}
.stg.on{color:var(--text)}
.stg.on i{background:var(--accent);border-color:var(--accent);box-shadow:0 0 .9rem var(--accent)}
.stg span.t{font-family:'JetBrains Mono',monospace;font-size:1.2rem}
.tabs{display:flex;gap:.5rem;margin:-.2rem 0 .7rem;flex-wrap:wrap}
.tabs button{font:600 .95rem 'JetBrains Mono',monospace;letter-spacing:.08em;text-transform:uppercase;border:1px solid var(--line);border-radius:99px;background:transparent;color:var(--dim);padding:.4rem .8rem;cursor:pointer}
.tabs button.on{color:var(--bg);background:var(--text);border-color:var(--text)}
.cap{font-size:1.05rem;color:var(--mute);line-height:1.35;margin-top:.5rem}
.clock .big{font:600 3.4rem/1 'JetBrains Mono',monospace;letter-spacing:-.02em}
.clock .big small{font-size:1.5rem;color:var(--dim);font-weight:400;margin-left:.4rem}
.clock .ph{margin-top:.6rem;font-size:1.3rem;line-height:1.3;color:var(--text);min-height:3.4rem}
.clock .slow{margin-top:.4rem;font-size:1.1rem;color:var(--dim)}
.clock .slow b{color:var(--accent);font-weight:600}
.qb{display:grid;grid-template-columns:1fr 1fr;gap:.9rem}
.qb .q{min-width:0}
.qb .nm{font:600 1.1rem 'JetBrains Mono',monospace;color:var(--dim);letter-spacing:.08em}
.qb .nm b{color:var(--text)}
.qb .rd{font:400 1.05rem 'JetBrains Mono',monospace;white-space:nowrap;color:var(--dim);margin-top:.2rem}
.qb .rd b{color:var(--text);font-weight:600}
.vz{display:inline-block;margin-left:.6rem;color:var(--accent);opacity:0;transition:opacity .2s}
.vz.on{opacity:1}
.out{font:600 1.35rem 'JetBrains Mono',monospace;margin-top:.5rem}
.out b{color:var(--accent)}
.bar{position:absolute;left:1.6rem;right:1.6rem;bottom:1.3rem;display:flex;gap:1rem;align-items:center;flex-wrap:wrap;pointer-events:none}
.bar>*{pointer-events:auto}
.tl{flex:1 1 24rem;min-width:18rem;display:flex;flex-direction:column;gap:.4rem;background:var(--panel);border:1px solid var(--line);border-radius:.8rem;padding:.6rem 1.2rem .5rem;-webkit-backdrop-filter:blur(1rem);backdrop-filter:blur(1rem)}
.tl .row{display:flex;gap:1rem;align-items:center}
.tl input[type=range]{flex:1;-webkit-appearance:none;appearance:none;height:.4rem;border-radius:99px;background:var(--line);outline:none}
.tl input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:1.5rem;height:1.5rem;border-radius:50%;background:var(--accent);border:0;cursor:pointer}
.tl input[type=range]::-moz-range-thumb{width:1.5rem;height:1.5rem;border-radius:50%;background:var(--accent);border:0;cursor:pointer}
.tl .lab{display:flex;justify-content:space-between;font:400 1rem 'JetBrains Mono',monospace;color:var(--mute);letter-spacing:.05em;text-transform:uppercase}
.tl .t{font:600 1.15rem 'JetBrains Mono',monospace;color:var(--text);min-width:9rem;text-align:right}
.modal{position:absolute;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:20;padding:2rem}
.modal[hidden]{display:none}
.modal .card{background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:1rem;max-width:104rem;width:100%;max-height:100%;overflow:auto;padding:2rem 2.4rem}
.modal h2{margin:0 0 .4rem;font:600 2rem Inter,sans-serif}
.modal p{color:var(--dim);font-size:1.3rem;line-height:1.5;margin:.3rem 0 1.2rem}
.modal table{border-collapse:collapse;width:100%;font-size:1.2rem}
.modal td,.modal th{border-top:1px solid var(--line);padding:.7rem .8rem;text-align:left;vertical-align:top;line-height:1.4}
.modal th{font:600 1rem 'JetBrains Mono',monospace;letter-spacing:.1em;color:var(--mute);text-transform:uppercase;border-top:0}
.tag{font:600 1rem 'JetBrains Mono',monospace;padding:.15rem .6rem;border-radius:99px;border:1px solid var(--line);color:var(--dim);white-space:nowrap}
.tag.src{color:var(--good);border-color:var(--good)}
.tag.asm{color:var(--accent);border-color:var(--accent)}
.modal .x{float:right}
.turn{display:none}
/* the tall layout: the machine on top, the panels below */
.tall #gl{height:var(--ch)}
.tall .top{position:absolute;left:1.2rem;right:1.2rem;top:1rem;display:flex;flex-direction:column;gap:.7rem;pointer-events:none}
.tall .ttl h1{font-size:2rem}
.tall .ttl p{display:none}
.tall .ctl{flex-wrap:wrap}
.tall .dock{position:absolute;left:0;right:0;top:var(--ch);bottom:0;overflow:auto;padding:1rem 1.2rem 1.4rem;display:grid;grid-template-columns:1fr 1fr;gap:.9rem;align-content:start;background:var(--bg)}
.tall .col{position:static;display:contents}
.tall .col .panel{background:var(--panel)}
.tall .bar{position:static;grid-column:1/-1;order:-1}
.tall .clock{grid-column:1/-1}
.tall .qbp{grid-column:1/-1}
.tall .co{font-size:1.2rem}
.tall .stagesp{display:none}
.tall .ctl{grid-column:1/-1;position:static;flex-wrap:wrap}
.tall .seg{flex-wrap:wrap;border-radius:1.4rem}
.tall .tl .lab{display:none}
.tall .tl{flex-basis:100%}
.tall .big{font-size:3rem}
@media (prefers-reduced-motion:reduce){.chip.on i{animation:none}}
`;

const COMPACT_CSS = `
.compact .ttl p{display:none}
.compact .ttl h1{font-size:2rem}
.compact .col.l{left:1.2rem;width:30rem;top:7.2rem;bottom:auto}
.compact .col.r{right:1.2rem;width:32rem;top:7.2rem;bottom:auto}
.compact .stagesp,.compact .schedp,.compact .powp,.compact .rop{display:block}
.compact .co i{display:none}
.compact .co{font-size:1.15rem}
.compact .drawer{position:absolute;left:1.2rem;right:1.2rem;top:6.5rem;bottom:7.6rem;z-index:6;display:none;grid-template-columns:repeat(auto-fit,minmax(30rem,1fr));gap:.9rem;align-content:start;overflow:auto;padding:1rem;background:var(--panel);border:1px solid var(--line);border-radius:1rem;-webkit-backdrop-filter:blur(1.4rem);backdrop-filter:blur(1.4rem);pointer-events:auto}
.compact .drawer.open{display:grid}
.compact .drawer .panel{background:transparent}
.compact .bar{gap:.6rem}
.compact .seg button,.compact .btn{padding:.6rem .9rem}
.drawer{display:none}
.wide .drawer,.tall .drawer{display:none!important}
`;
const TIERS_NOTE = 'Time is slowed so you can see it: the clock shows real nanoseconds.';

// Model only (the user's call): the 3D machine with its labels and the view bar; no title, no panels, no timeline.
const MODEL_ONLY_CSS = `
.top,.col,.dock,.drawer,.tl{display:none!important}
.bar,.tall .bar{position:absolute;left:1.2rem;right:1.2rem;bottom:1.2rem;justify-content:center;grid-column:auto;order:0}
/* the controls, in the QuantumViz page's own type: Inter, sentence case, one quiet glass bar */
#qc .bar{gap:10px;align-items:center}
#qc .seg,#qc .btn.play{border:1px solid color-mix(in srgb,var(--text) 12%,transparent);border-radius:999px;background:color-mix(in srgb,var(--bg) 70%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
#qc .seg{display:inline-flex;gap:2px;padding:4px;overflow:visible}
#qc .seg button,#qc .btn.play{font:500 14px/1 Inter,system-ui,-apple-system,sans-serif;letter-spacing:-.005em;text-transform:none;color:color-mix(in srgb,var(--text) 62%,transparent);padding:10px 16px;border-radius:999px;border:0;background:transparent;transition:background .2s,color .2s}
#qc .seg button:hover,#qc .btn.play:hover{color:var(--text);background:color-mix(in srgb,var(--text) 7%,transparent)}
#qc .seg button.on{color:var(--text);background:color-mix(in srgb,var(--text) 13%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--text) 14%,transparent)}
#qc .btn.play{display:inline-flex;align-items:center;gap:9px;padding:11px 18px 11px 15px;border:1px solid color-mix(in srgb,var(--text) 12%,transparent);background:color-mix(in srgb,var(--bg) 70%,transparent);color:var(--text)}
#qc .btn.play::before{content:"";width:9px;height:9px;border-radius:1.5px;background:currentColor}
#qc .btn.play.paused::before{width:9px;height:11px;border-radius:0;clip-path:polygon(0 0,100% 50%,0 100%)}
#qc .seg button:focus-visible,#qc .btn.play:focus-visible{outline:2px solid color-mix(in srgb,var(--text) 45%,transparent);outline-offset:2px}
`;

export const CSS = CSS_BASE + COMPACT_CSS + MODEL_ONLY_CSS;

/** builds the console DOM inside #app and returns the handles; update(S, ctx) redraws it for one frame */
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

  const top = el('div', 'top');
  const ttl = el('div', 'ttl', '<h1>How a quantum computer <span>works</span>, taken apart</h1><p>A generic IBM-style superconducting system: a dilution refrigerator and its transmon chip, running a Bell-pair circuit. One input drives every part, panel and number.</p>');
  const ctl = el('div', 'ctl');
  const themeSeg = el('div', 'seg', '<button data-th="dark">Dark</button><button data-th="light">Light</button>');
  const srcBtn = el('button', 'btn', 'Sources & assumptions');
  const tourChip = el('div', 'chip on', '<i></i>Auto tour · click to take over');
  const panelsBtn = el('button', 'btn', 'Panels');
  panelsBtn.style.display = 'none';
  ctl.append(tourChip, themeSeg, srcBtn, panelsBtn);
  top.append(ttl, ctl);
  root.appendChild(top);

  // ------------------------------------------------------------------------------------------ left column
  const dock = el('div', 'dock');
  const colL = el('aside', 'col l');
  const colR = el('aside', 'col r');
  const mkPanel = (cls, title, em) => {
    const p = el('section', 'panel ' + cls);
    p.appendChild(el('h3', '', `<span>${title}</span>${em ? `<em>${em}</em>` : ''}`));
    return p;
  };
  const pStages = mkPanel('stagesp', 'Cold stages', 'typical');
  const stg = el('div', 'stages');
  const stRows = STAGES.map((s) => {
    const r = el('div', 'stg', `<i></i><span>${s.name}</span><span class="t">${s.label}</span>`);
    stg.appendChild(r);
    return r;
  });
  pStages.appendChild(stg);
  pStages.appendChild(el('div', 'cap', 'The lit stage is where a pulse is passing right now.'));
  const pPower = mkPanel('grow powp', 'Power along the line', 'dBm');
  const tabs = el('div', 'tabs');
  const LINE_TABS = [['D0', 'Drive'], ['F', 'Flux'], ['RIN', 'Readout in'], ['ROUT', 'Readout out']];
  const tabBtns = LINE_TABS.map(([id, t]) => {
    const b = el('button', '', t);
    b.dataset.id = id;
    tabs.appendChild(b);
    return b;
  });
  const cvPower = el('canvas', 'ch');
  pPower.append(tabs, cvPower, el('div', 'cap', 'Bright line: the pulse as it is now. Grey: its peak level. Each step down is an attenuator; each step up is gain.'));
  

  // ------------------------------------------------------------------------------------------ right column
  const pClock = mkPanel('clock', 'Clock', 'story time → real time');
  const bigT = el('div', 'big');
  const phase = el('div', 'ph');
  const slow = el('div', 'slow');
  pClock.append(bigT, phase, slow);
  const pSched = mkPanel('schedp', 'What the instruments send', 'AWG time');
  const cvSched = el('canvas', 'ch');
  pSched.append(cvSched, el('div', 'cap', 'Carrier 4.97 GHz: 159 cycles fit in a 32 ns pulse, too fine to draw. The axis is compressed after 230 ns.'));
  const pQ = mkPanel('qbp', 'The qubits', 'Bloch spheres from the real state');
  const qb = el('div', 'qb');
  const qEls = [0, 1].map((k) => {
    const q = el('div', 'q');
    const nm = el('div', 'nm', `<b>q${k}</b> · ${QB.f01[k].toFixed(3)} GHz`);
    const cv = el('canvas', 'ch');
    const rd = el('div', 'rd');
    q.append(nm, cv, rd);
    qb.appendChild(q);
    return {cv, rd, nm};
  });
  const cvProb = el('canvas', 'ch');
  const vz = el('div', 'cap', `Virtual Z on q1 at 144 ns: <span class="vz">● a software frame change, no pulse</span>`);
  pQ.append(qb, cvProb, vz);
  const pRO = mkPanel('rop', 'Readout', 'IQ plane, 1.5 % overlap');
  const ioRow = el('div', 'qb');
  const ioEls = [0, 1].map((k) => {
    const q = el('div', 'q');
    const nm = el('div', 'nm', `<b>q${k}</b>`);
    const cv = el('canvas', 'ch');
    q.append(nm, cv);
    ioRow.appendChild(q);
    return {cv};
  });
  const outTxt = el('div', 'out');
  pRO.append(ioRow, outTxt, el('div', 'cap', 'Dots: 240 earlier shots of this circuit. The bright dot is the shot being read out now.'));
  colL.append(pStages, pSched, pPower);
  colR.append(pClock, pQ, pRO);

  // ------------------------------------------------------------------------------------------ the bottom bar
  const bar = el('div', 'bar');
  const viewSeg = el('div', 'seg');
  const VIEWS = [['overview', 'Overview'], ['cryostat', 'Cryostat'], ['wiring', 'Wiring'], ['readout', 'Readout chain'], ['chip', 'Chip']];
  const viewBtns = {};
  for (const [id, t] of VIEWS) {
    const b = el('button', '', t);
    b.dataset.view = id;
    viewSeg.appendChild(b);
    viewBtns[id] = b;
  }
  const shSeg = el('div', 'seg', '<button data-sh="off">Shields off</button><button data-sh="glass">Glass</button><button data-sh="section">Cutaway</button>');
  const tl = el('div', 'tl');
  const row = el('div', 'row');
  const playBtn = el('button', 'btn play', 'Stop');
  const rewBtn = el('button', 'btn', '⟲');
  rewBtn.title = 'Restart';
  const slider = el('input');
  slider.type = 'range';
  slider.min = 0;
  slider.max = S_TOTAL;
  slider.step = 0.01;
  slider.value = 0;
  slider.setAttribute('aria-label', 'Story time');
  const tTxt = el('div', 't');
  row.append(playBtn, rewBtn, slider, tTxt);
  const lab = el('div', 'lab');
  lab.style.position = 'relative';
  lab.style.height = '1.3rem';
  for (const [t, name] of [[6, 'Drive pulses'], [12.4, 'CZ'], [22.5, 'H on q1'], [29.5, 'Readout 2 µs'], [43, 'Result']]) {
    const sp = el('span', '', name);
    sp.style.cssText = `position:absolute;left:${((t / S_TOTAL) * 100).toFixed(2)}%;white-space:nowrap`;
    lab.appendChild(sp);
  }
  tl.append(row, lab);
  bar.append(viewSeg, shSeg, tl);
  bar.prepend(playBtn);   // (model only: Play / Stop sits in the view bar; the timeline it came with is hidden)
  root.append(colL, colR, bar);
  root.append(dock);
  const drawer = el('div', 'drawer');
  root.append(drawer);
  panelsBtn.addEventListener('click', () => {
    drawer.classList.toggle('open');
    panelsBtn.classList.toggle('on', drawer.classList.contains('open'));
  });
  // in the tall layout the columns and the bar move into the dock
  const layoutMode = (mode, chPx) => {
    root.className = mode;
    root.style.setProperty('--ch', `${chPx}px`);
    panelsBtn.style.display = mode === 'compact' ? '' : 'none';
    if (mode === 'tall') {
      dock.prepend(ctl);
      dock.append(colR, colL);
      root.append(bar);   // (model only: the view bar stays over the model, not in the dock)
    } else {
      top.append(ctl);
      root.append(colL, colR, bar);
      if (mode === 'compact') {
        colL.append(pClock);
        colR.append(pQ);
        drawer.append(pStages, pSched, pPower, pRO);
      } else {
        colL.append(pStages, pSched, pPower);
        colR.append(pClock, pQ, pRO);
        drawer.classList.remove('open');
        panelsBtn.classList.remove('on');
      }
    }
  };

  const modal = el('div', 'modal');
  modal.hidden = true;
  const card = el('div', 'card');
  card.innerHTML = `<button class="btn x">Close ✕</button><h2>Sources and assumptions</h2><p>This is a generic IBM-style system, not any specific machine. <span class="tag src">sourced</span> numbers come from the papers and pages named; <span class="tag">typical</span> ones are typical of IBM-class devices; <span class="tag asm">assumed</span> ones are chosen here and labelled. ${TIERS_NOTE}</p><table><tr><th>What</th><th>Value</th><th></th><th>Where from</th></tr>${SOURCES.map((s) => `<tr><td>${s.k}</td><td>${s.v}</td><td><span class="tag ${s.tag}">${{src: 'sourced', typ: 'typical', asm: 'assumed'}[s.tag]}</span></td><td>${s.s}</td></tr>`).join('')}</table>`;
  modal.appendChild(card);
  root.appendChild(modal);
  card.querySelector('.x').addEventListener('click', () => (modal.hidden = true));
  modal.addEventListener('pointerdown', (e) => e.target === modal && (modal.hidden = true));
  srcBtn.addEventListener('click', () => (modal.hidden = false));

  // ------------------------------------------------------------------------------------------ charts
  const ctxOf = (cv, h) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = cv.clientWidth || 300;
    const px = parseFloat(getComputedStyle(document.documentElement).fontSize) || 10;
    const H = Math.round(h * px);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(H * dpr);
      cv.style.height = `${H}px`;
    }
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, H);
    return {c, w, H, px};
  };
  const css = (v) => getComputedStyle(root).getPropertyValue(v).trim();
  let C = {};
  const readColours = () => {
    C = {text: css('--text'), dim: css('--dim'), mute: css('--mute'), line: css('--line'), accent: css('--accent'), gold: css('--gold'), steel: css('--steel'), copper: css('--copper')};
  };
  const mono = (px) => `500 ${px}px "JetBrains Mono", monospace`;

  // the pulse schedule
  const T0 = -10;
  const T1 = 230;
  const T2 = SEQ.ro.t1 + 40;
  const xOfTau = (tau, w, pad) => {
    const a = w - pad * 2;
    if (tau <= T1) return pad + ((tau - T0) / (T1 - T0)) * a * 0.7;
    return pad + a * 0.7 + ((tau - T1) / (T2 - T1)) * a * 0.3;
  };
  const rows = [
    ['q0 drive', ['D0'], 'D0'],
    ['q1 drive', ['D1'], 'D1'],
    ['coupler flux', ['F'], 'F'],
    ['readout', ['RIN'], 'RIN'],
  ];
  const drawSched = (S) => {
    const {c, w, H, px} = ctxOf(cvSched, 11);
    const pad = px * 0.4;
    const rh = (H - px * 2.2) / rows.length;
    c.font = mono(px * 0.95);
    rows.forEach(([name, , id], i) => {
      const y0 = i * rh + px * 0.2;
      const base = y0 + rh - px * 0.4;
      const hh = rh - px * 1.3;
      c.strokeStyle = C.line;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(pad, base);
      c.lineTo(w - pad, base);
      c.stroke();
      c.fillStyle = C.mute;
      c.textAlign = 'left';
      c.fillText(name, pad, y0 + px * 0.9);
      // the envelope
      c.beginPath();
      c.moveTo(pad, base);
      const n = Math.round(w);
      for (let k = 0; k <= n; k++) {
        const xr = (k / n) * (w - pad * 2);
        const tauK = xr <= (w - pad * 2) * 0.7 ? T0 + (xr / ((w - pad * 2) * 0.7)) * (T1 - T0) : T1 + ((xr - (w - pad * 2) * 0.7) / ((w - pad * 2) * 0.3)) * (T2 - T1);
        let e = 0;
        for (const wn of LAUNCH[id]) e = Math.max(e, env(wn, tauK));
        c.lineTo(pad + xr, base - e * hh);
      }
      c.lineTo(w - pad, base);
      c.closePath();
      const on = LAUNCH[id].some((wn) => S.tau >= wn.t0 && S.tau <= wn.t1);
      c.fillStyle = on ? C.accent : C.gold;
      c.globalAlpha = on ? 0.9 : 0.35;
      c.fill();
      c.globalAlpha = 1;
    });
    // the break and the now line
    const xb = xOfTau(T1, w, pad);
    c.strokeStyle = C.mute;
    c.setLineDash([3, 3]);
    c.beginPath();
    c.moveTo(xb, 0);
    c.lineTo(xb, H - px * 1.6);
    c.stroke();
    c.setLineDash([]);
    const xn = xOfTau(Math.max(T0, Math.min(T2, S.tau)), w, pad);
    c.strokeStyle = C.text;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(xn, 0);
    c.lineTo(xn, H - px * 1.6);
    c.stroke();
    c.fillStyle = C.mute;
    c.textAlign = 'center';
    for (const t of [0, 100, 200]) c.fillText(`${t}`, xOfTau(t, w, pad), H - px * 0.5);
    c.fillText('1000', xOfTau(1000, w, pad), H - px * 0.5);
    c.fillText('2200 ns', xOfTau(2200, w, pad) - px, H - px * 0.5);
  };

  // power along the line
  const stationMm = (id) => {
    const st = CH[id];
    const out = !!LINES[id].out;
    // the distance along the line at which each plate is reached
    const pos = {};
    for (const s of st) {
      if (s.kind === 'cable' && s.from !== undefined) {
        pos[s.from] = pos[s.from] ?? s.mm0;
        pos[s.to] = s.mm1;
      }
    }
    return pos;
  };
  const drawPower = (S, id) => {
    const {c, w, H, px} = ctxOf(cvPower, 22);
    const st = CH[id];
    const total = st.total;
    const L = px * 3.6;
    const R = px * 0.6;
    const Tp = px * 0.6;
    const B = px * 2.6;
    const ymin = -140;
    const ymax = 10;
    const RC = 2000;
    const rackFirst = !LINES[id].out;
    const span = w - L - R;
    const sRack = span * 0.11;
    const X = (mm) => {
      if (rackFirst) return mm <= RC ? L + (mm / RC) * sRack : L + sRack + ((mm - RC) / (total - RC)) * (span - sRack);
      return mm >= total - RC ? L + (span - sRack) + ((mm - (total - RC)) / RC) * sRack : L + (mm / (total - RC)) * (span - sRack);
    };
    const Y = (d) => Tp + ((ymax - d) / (ymax - ymin)) * (H - Tp - B);
    c.font = mono(px * 0.95);
    c.textAlign = 'right';
    c.lineWidth = 1;
    for (let d = -120; d <= 0; d += 40) {
      c.strokeStyle = C.line;
      c.beginPath();
      c.moveTo(L, Y(d));
      c.lineTo(w - R, Y(d));
      c.stroke();
      c.fillStyle = C.mute;
      c.fillText(`${d}`, L - px * 0.5, Y(d) + px * 0.3);
    }
    // stage columns
    const pos = stationMm(id);
    c.textAlign = 'center';
    for (const s of STAGES) {
      const mm = pos[s.id];
      if (mm === undefined) continue;
      c.strokeStyle = C.line;
      c.beginPath();
      c.moveTo(X(mm), Tp);
      c.lineTo(X(mm), H - B);
      c.stroke();
      c.fillStyle = C.mute;
      c.fillText(s.id === 'rt' ? 'flange' : s.short, X(mm), H - B + px * 1.3);
    }
    c.fillText('chip', id === 'ROUT' ? L + px * 0.2 : w - R - px * 0.4, H - B + px * 2.5);
    c.fillText('rack', id === 'ROUT' ? w - R - px * 1.2 : L + px * 0.6, H - B + px * 2.5);
    // the peak profile (grey, stepped) and the pulse now (accent)
    const prof = profile(id, S.tau);
    c.strokeStyle = C.mute;
    c.lineWidth = 1.5;
    c.beginPath();
    prof.forEach((p, i) => (i ? c.lineTo(X(p.mm), Y(p.peak)) : c.moveTo(X(p.mm), Y(p.peak))));
    c.stroke();
    let active = false;
    c.strokeStyle = C.accent;
    c.lineWidth = 2.6;
    c.beginPath();
    let pen = false;
    let front = null;
    for (const p of prof) {
      if (p.dbm <= -139) {
        pen = false;
        continue;
      }
      active = true;
      if (!pen) c.moveTo(X(p.mm), Y(p.dbm));
      else c.lineTo(X(p.mm), Y(p.dbm));
      pen = true;
      if (!front || p.dbm > front.dbm - 20) front = front && front.dbm > p.dbm ? front : p;
    }
    c.stroke();
    c.fillStyle = C.text;
    c.textAlign = 'left';
    c.font = mono(px * 1.0);
    const end = st.pEnd;
    c.fillText(id === 'ROUT' ? `at the digitiser ${end.toFixed(1)} dBm` : `at the chip ${end.toFixed(1)} dBm`, L + px * 0.4, Tp + px * 1.1);
    return active;
  };

  // a Bloch sphere on a 2D canvas: the real reduced vector (shorter than 1 when the qubit is entangled)
  const proj = (x, y, z) => {
    const a = (-38 * Math.PI) / 180;
    const t = (16 * Math.PI) / 180;
    const xr = x * Math.cos(a) - y * Math.sin(a);
    const yr = x * Math.sin(a) + y * Math.cos(a);
    return [xr, z * Math.cos(t) - yr * Math.sin(t)];
  };
  const drawBloch = (cv, b, extra) => {
    const {c, w, H, px} = ctxOf(cv, 11);
    const R = Math.min(w, H) * 0.34;
    const cx = w / 2;
    const cy = H / 2 + px * 0.55;
    const P = (x, y, z) => {
      const [u, v] = proj(x, y, z);
      return [cx + u * R, cy - v * R];
    };
    c.lineWidth = 1;
    c.strokeStyle = C.mute;
    c.beginPath();
    c.arc(cx, cy, R, 0, Math.PI * 2);
    c.stroke();
    const circle = (fn, dash) => {
      c.beginPath();
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const [x, y] = P(...fn(a));
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.setLineDash(dash || []);
      c.stroke();
      c.setLineDash([]);
    };
    c.strokeStyle = C.line;
    circle((a) => [Math.cos(a), Math.sin(a), 0]);
    circle((a) => [Math.cos(a), 0, Math.sin(a)], [2, 3]);
    circle((a) => [0, Math.cos(a), Math.sin(a)], [2, 3]);
    c.strokeStyle = C.mute;
    for (const [d, lab, o] of [[[0, 0, 1], '|0⟩', [0, -6]], [[0, 0, -1], '|1⟩', [0, 12]], [[1, 0, 0], '|+⟩', [6, 4]], [[0, 1, 0], '|+i⟩', [4, -4]]]) {
      const [x0, y0] = P(-d[0] * (lab === '|0⟩' || lab === '|1⟩' ? 0 : 1), -d[1] * (lab === '|+i⟩' ? 1 : 0), -d[2] * (lab === '|0⟩' || lab === '|1⟩' ? 1 : 0));
      const [x1, y1] = P(...d);
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
      c.fillStyle = C.dim;
      c.font = mono(px * 0.9);
      c.textAlign = 'center';
      c.fillText(lab, x1 + o[0] * px * 0.18, y1 + o[1] * px * 0.18);
    }
    // the state
    const [vx, vy] = P(b.x, b.y, b.z);
    c.strokeStyle = C.accent;
    c.fillStyle = C.accent;
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(vx, vy);
    c.stroke();
    c.beginPath();
    c.arc(vx, vy, px * (b.len > 0.05 ? 0.45 : 0.55), 0, Math.PI * 2);
    c.fill();
    if (b.len < 0.05) {
      c.strokeStyle = C.accent;
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(cx, cy, px * 0.95, 0, Math.PI * 2);
      c.stroke();
    }
  };

  // the four basis-state probabilities
  const drawProbs = (S) => {
    const {c, w, H, px} = ctxOf(cvProb, 5);
    const labels = ['|00⟩', '|01⟩', '|10⟩', '|11⟩'];
    const bw = (w - px * 1) / 4;
    c.font = mono(px * 0.95);
    labels.forEach((l, i) => {
      const x = px * 0.5 + i * bw;
      const pr = S.probs[i];
      c.fillStyle = C.line;
      c.fillRect(x + bw * 0.12, px * 0.3, bw * 0.76, H - px * 2.2);
      c.fillStyle = C.accent;
      const hh = (H - px * 2.2) * pr;
      c.fillRect(x + bw * 0.12, px * 0.3 + (H - px * 2.2) - hh, bw * 0.76, hh);
      c.fillStyle = C.dim;
      c.textAlign = 'center';
      c.fillText(l, x + bw / 2, H - px * 0.55);
      c.fillStyle = C.text;
      if (pr > 0.01) c.fillText(pr.toFixed(2), x + bw / 2, px * 0.3 + (H - px * 2.2) - hh - px * 0.35 < px * 1 ? px * 1.2 : px * 0.3 + (H - px * 2.2) - hh - px * 0.35);
    });
  };

  // the IQ plane for one qubit
  const shot = SHOTS();
  const drawIQ = (cv, k, S) => {
    const {c, w, H, px} = ctxOf(cv, 11);
    const cx = w / 2;
    const cy = H / 2;
    const sc = Math.min(w, H) * 0.3;
    const X = (v) => cx + v * sc;
    const Y = (v) => cy - v * sc;
    c.strokeStyle = C.line;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, cy);
    c.lineTo(w, cy);
    c.moveTo(cx, 0);
    c.lineTo(cx, H);
    c.stroke();
    c.fillStyle = C.mute;
    c.font = mono(px * 0.9);
    c.textAlign = 'left';
    c.fillText('I', w - px * 0.9, cy - px * 0.3);
    c.fillText('Q', cx + px * 0.3, px * 0.9);
    // the decision line (halfway between the two states)
    c.strokeStyle = C.mute;
    c.setLineDash([3, 3]);
    c.beginPath();
    c.moveTo(0, cy);
    c.lineTo(w, cy);
    c.stroke();
    c.setLineDash([]);
    // the earlier shots
    c.fillStyle = C.steel;
    c.globalAlpha = 0.45;
    for (const p of shot.cloud[k]) c.fillRect(X(p[0]) - 1, Y(p[1]) - 1, 2.2, 2.2);
    c.globalAlpha = 1;
    // the two ideal responses
    RO.s.forEach((s, i) => {
      c.strokeStyle = C.text;
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(X(s[0]), Y(s[1]), px * 0.55, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = C.text;
      c.textAlign = 'center';
      c.fillText(i ? '|1⟩' : '|0⟩', X(s[0]) + px * 1.9, Y(s[1]) + px * 0.3);
    });
    // this shot: the running average wanders out of the origin and settles
    if (S.tc > SEQ.ro.t0) {
      const t = Math.min(S.tc, SEQ.ro.t1 + 60);
      c.strokeStyle = C.accent;
      c.lineWidth = 1.6;
      c.globalAlpha = 0.8;
      c.beginPath();
      const n = 40;
      for (let i = 0; i <= n; i++) {
        const tt = SEQ.ro.t0 + ((t - SEQ.ro.t0) * i) / n;
        const p = roPoint(shot, k, tt);
        i ? c.lineTo(X(p.x), Y(p.y)) : c.moveTo(X(p.x), Y(p.y));
      }
      c.stroke();
      c.globalAlpha = 1;
      const p = roPoint(shot, k, t);
      c.fillStyle = C.accent;
      c.beginPath();
      c.arc(X(p.x), Y(p.y), px * 0.5, 0, Math.PI * 2);
      c.fill();
    }
  };

  // ------------------------------------------------------------------------------------------ callouts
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

  // ------------------------------------------------------------------------------------------ the frame
  let lineSel = 'D0';
  tabBtns.forEach((b) => b.addEventListener('click', () => (lineSel = b.dataset.id, ui.onLine?.(lineSel))));
  let frameN = 0;
  const update = (S, ctx) => {
    readColours();
    frameN++;
    // tabs, stage list, clock
    tabBtns.forEach((b) => b.classList.toggle('on', b.dataset.id === (ctx.line || lineSel)));
    const sel = ctx.line || lineSel;
    const pos = stationMm(sel);
    STAGES.forEach((s, i) => {
      const mm = pos[s.id];
      let on = false;
      if (mm !== undefined) {
        for (const wn of LAUNCH[sel]) {
          const tl = S.tau - mm / 209.85;
          on = on || env(wn, tl) > 0.02;
        }
      }
      stRows[i].classList.toggle('on', on);
    });
    const tcShow = S.tc;
    setText(bigT, 0, `${fmt(tcShow, 0)}<small>ns</small>`);
    setText(phase, 0, S.phase.text);
    setText(slow, 0, Number.isFinite(S.slow) ? `Real time slowed <b>${sup(S.slow)}</b> × · chip time (0 = first pulse reaches the chip)` : 'Paused');
    // charts (every other frame on slow devices)
    if (ctx.snap || frameN % 2 === 0) {
      drawSched(S);
      drawPower(S, sel);
      drawProbs(S);
    }
    if (ctx.snap || frameN % 2 === 1) {
      drawBloch(qEls[0].cv, S.b[0]);
      drawBloch(qEls[1].cv, S.b[1]);
      drawIQ(ioEls[0].cv, 0, S);
      drawIQ(ioEls[1].cv, 1, S);
    }
    qEls.forEach((q, k) => {
      const b = S.b[k];
      setText(q.rd, 0, `P(1) <b>${b.p1.toFixed(2)}</b> · |r| <b>${b.len.toFixed(2)}</b>`);
    });
    vz.querySelector('.vz').classList.toggle('on', S.tc >= SEQ.vz.t && S.tc < SEQ.y90b.t1 + 20);
    if (S.tc >= SEQ.ro.t1) {
      const a = [assigned(shot, 0), assigned(shot, 1)];
      setText(outTxt, 0, `Measured: q0 = <b>${a[0]}</b>, q1 = <b>${a[1]}</b> → |<b>${a[1]}${a[0]}</b>⟩`);
    } else if (S.tc > SEQ.ro.t0) setText(outTxt, 0, 'Reading out…');
    else setText(outTxt, 0, '<span style="color:var(--mute)">Not measured yet</span>');
    // timeline
    if (!ctx.dragging) slider.value = S.s;
    setText(tTxt, 0, `${S.s.toFixed(1)} s / ${S_TOTAL} s`);
    tourChip.classList.toggle('on', !!ctx.tour);
    setText(tourChip, 0, ctx.tour ? '<i></i>Auto tour · click to take over' : '▶ Resume the tour');
    setText(playBtn, 0, ctx.paused ? 'Play' : 'Stop');
    playBtn.classList.toggle('paused', !!ctx.paused);
    for (const [id, b] of Object.entries(viewBtns)) b.classList.toggle('on', ctx.view === id);
    shSeg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.sh === ctx.shields));
    themeSeg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.th === ctx.theme));
  };
  const setThemeVars = (name) => {
    const t = THEMES[name];
    const s = document.documentElement.style;
    s.setProperty('--bg', t.bg);
    s.setProperty('--text', t.text);
    s.setProperty('--dim', t.dim);
    s.setProperty('--mute', t.mute);
    s.setProperty('--line', t.line);
    s.setProperty('--panel', t.panel);
    s.setProperty('--accent', t.accent);
    s.setProperty('--gold', t.gold);
    s.setProperty('--copper', t.copper);
    s.setProperty('--steel', t.steel);
    document.documentElement.dataset.theme = name;
  };

  const ui = {root, canvas, svg, tourChip, themeSeg, shSeg, viewBtns, viewSeg, playBtn, rewBtn, slider, bar, modal, update, setCallouts, setThemeVars, layoutMode, get line() { return lineSel; }, setLine: (id) => (lineSel = id), onLine: null};
  return ui;
}
