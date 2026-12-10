// Quantum-computer teardown · the page you drive. Left alone it plays the Bell-pair sequence as an auto tour (the camera
// follows the pulse down the line, dives to the chip, follows the readout back up); any click, drag, wheel or key hands
// control over, 25 s of quiet hands it back. One input (story time s) drives every part and panel.
import {warmComposer} from 'teardown-kit/warm.js';
import {at} from './kin.js';
import {S_TOTAL, THEMES, V_COAX} from './params.js';
import {createStage} from './stage.js';
import {CSS, createUI} from './ui.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sst = (x) => {
  const k = clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};
const D2R = Math.PI / 180;
const IDLE = 25;
const wrapA = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

export function runLive() {
  const q = new URLSearchParams(location.search);
  const capture = !!window.__CAPTURE || q.has('capture');
  const cfg = {theme: q.get('theme') === 'light' ? 'light' : 'dark', view: null, shields: null, ...(window.__SIM_CONFIG || {})};
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const app = document.getElementById('app');
  const ui = createUI(app);
  const st = createStage(ui.canvas);
  window.__qcStage = st;   // (for measuring; nothing uses it)
  const mc = st.machine;
  const A = mc.anchors;
  const CC = mc.chipCentre;

  // ------------------------------------------------------------------------------------------ the views
  const V = {
    overview: {tx: 0, ty: -0.5, tz: 0, az: 28, el: 11, d: 3.9, shields: 'off', dimP: 0, dimD: 0},
    cryostat: {tx: 0, ty: -0.56, tz: 0, az: 20, el: 6, d: 3.4, shields: 'section', dimP: 0, dimD: 0},
    wiring: {tx: 0.0, ty: -0.52, tz: 0.1, az: 4, el: 5, d: 2.9, shields: 'off', dimP: 0.62, dimD: 0.7},
    readout: {tx: 0.07, ty: -0.78, tz: 0.06, az: 46, el: 14, d: 1.7, shields: 'off', dimP: 0.5, dimD: 0.65},
    chip: {tx: CC.x, ty: CC.y, tz: CC.z, az: 14, el: 52, d: 0.05, shields: 'off', dimP: 0.4, dimD: 0.7},
    rt: {tx: 0.3, ty: 0.1, tz: 0.1, az: 22, el: 12, d: 1.5, shields: 'off', dimP: 0, dimD: 0},
  };
  const CO = {
    overview: [['rack', 'Room-temperature instruments', 'AWG + readout electronics'], ['flange', 'Vacuum flange · 300 K', 'every line enters here'], ['p:k50', '50 K plate', 'pulse-tube cooled'], ['p:k4', '4 K plate', 'pulse-tube cooled'], ['p:still', 'Still · ≈ 0.9 K', ''], ['p:cp', 'Cold plate · ≈ 100 mK', ''], ['p:mxc', 'Mixing chamber · ≈ 10 mK', 'the coldest plate'], ['sample', 'Sample box', 'the quantum chip is inside']],
    cryostat: [['flange', 'Vacuum flange · 300 K', ''], ['p:k50', '50 K plate', 'and its radiation shield'], ['p:k4', '4 K plate', 'and its radiation shield'], ['p:still', 'Still · ≈ 0.9 K', ''], ['p:cp', 'Cold plate · ≈ 100 mK', ''], ['p:mxc', 'Mixing chamber · ≈ 10 mK', ''], ['column', 'Dilution unit', 'the cooling column'], ['shield:ovc', 'Outer vacuum can', 'shown as glass']],
    wiring: [['rack', 'Instruments', 'a pulse starts here'], ['att:k4', '20 dB attenuator · 4 K', ''], ['att:cp', '20 dB attenuator · cold plate', ''], ['att:mxc', '20 dB attenuator · mixing chamber', '60 dB in all'], ['bundle', 'Other control lines', 'not modelled'], ['sample', 'Sample box', 'five tracked lines end here']],
    readout: [['iso', 'Isolator', '× 2, either side of the TWPA'], ['twpa', 'TWPA', '+20 dB, first amplifier'], ['filter', 'Band-pass filter', ''], ['circ', 'Circulator · cold plate', ''], ['hemt', 'HEMT · 4 K', '+38 dB'], ['rack', 'Room-temperature amplifier + digitiser', '']],
    chip: [['chip:q0', 'Transmon q0', '4.970 GHz'], ['chip:q1', 'Transmon q1', '4.872 GHz'], ['chip:coupler', 'Tunable coupler', 'the CZ acts here'], ['chip:res', 'Readout resonator', '7.0 GHz, one per qubit'], ['chip:feed', 'Readout feedline', ''], ['chip:idle', 'Idle transmon', 'the chip is a lattice']],
    rt: [['rack', 'Room-temperature instruments', ''], ['flange', 'Vacuum flange', '']],
  };
  // the auto tour, edited the way the teardown kit's examples are (sims/v8-shared/film.js, camAt): a list of shots; each move
  // blends from the shot before into the next over its own length with a quintic ease (zero speed and zero acceleration at
  // both ends, so a move never jerks into or out of a shot), the azimuth the short way round, easing out a little through
  // wide swings. On top of every shot, one slow drift that never stops and repeats exactly once per loop, so the camera is
  // never parked and the loop's end meets its start. The camera still reaches the chip as the first pulse does (7.7 s).
  const SHOTS = [
    {t: 0, v: 'overview', dur: 0},
    {t: 0.2, v: 'cryostat', dur: 3.2},
    {t: 3.4, v: 'rt', dur: 2.1},
    {t: 5.5, v: 'chip', dur: 2.2},
    {t: 11.5, v: 'overview', dur: 3.6},   // once the chip has been seen (the first pulses arrive at 7.7 s), back to the whole machine while the gates run
    {t: 30.4, v: 'rt', dur: 2.8},
    {t: 33.2, v: 'readout', dur: 2.4},
    {t: 39.6, v: 'overview', dur: 3.6},   // (the second visit to the chip is gone: from the readout chain straight back to the whole machine)
  ];
  const smoother = (x) => {
    const u = clamp(x, 0, 1);
    return u * u * u * (u * (u * 6 - 15) + 10);
  };
  const lerpCam = (a, b, k) => {
    const e = smoother(k);
    const dAz = wrapA(b.az - a.az);
    const swing = Math.min(1, Math.abs(dAz) / 90);
    return {
      tx: a.tx + (b.tx - a.tx) * e, ty: a.ty + (b.ty - a.ty) * e, tz: a.tz + (b.tz - a.tz) * e,
      az: a.az + dAz * e, el: a.el + (b.el - a.el) * e,
      d: Math.exp(Math.log(a.d) + (Math.log(b.d) - Math.log(a.d)) * e) * (1 + 0.35 * swing * Math.sin(Math.PI * e)),
      dimP: a.dimP + (b.dimP - a.dimP) * e, dimD: a.dimD + (b.dimD - a.dimD) * e,
      shields: k < 0.5 ? a.shields : b.shields,
    };
  };
  const TAU = Math.PI * 2;
  const tourCam = (s) => {
    let i = 0;
    while (i < SHOTS.length - 1 && s >= SHOTS[i + 1].t) i++;
    const sh = SHOTS[i];
    const k = sh.dur > 0 ? clamp((s - sh.t) / sh.dur, 0, 1) : 1;
    const cam = k < 1 && i > 0 ? lerpCam(V[SHOTS[i - 1].v], V[sh.v], k) : {...V[sh.v]};
    cam.view = k < 0.5 && i > 0 ? SHOTS[i - 1].v : sh.v;
    if (!RM) {
      const p = TAU * s / S_TOTAL;   // (one loop of the tour is one period, so the drift meets itself where the loop starts again)
      cam.az += 9 * Math.sin(p) + 3 * Math.sin(3 * p + 0.7);
      cam.el += 2.5 * Math.sin(2 * p + 1.3);
      cam.d *= 1 + 0.035 * Math.sin(2 * p + 0.4);
    }
    return cam;
  };

  // ------------------------------------------------------------------------------------------ state
  let s = 0;
  let tourT0 = -1e9;   // when the tour last took the camera back (its first 1.2 s ease in from wherever the visitor left it)
  let speed = 1;
  let paused = false;
  let tour = !RM && !cfg.view;
  let view = cfg.view || 'overview';
  let shields = cfg.shields || 'off';
  let theme = cfg.theme;
  let line = 'D0';
  const lineFor = (S) => (S.tau < 0 ? 'D0' : S.tc >= 200 - 14.9 ? (S.tau < 200 + 15 ? 'RIN' : 'ROUT') : S.tc > 36 && S.tc < 146 ? 'F' : 'D0');
  let lastInput = -1e9;
  let now = 0;
  let swayT = 0;   // the slow camera sway runs on its own clock, which stops with Stop
  const off = {az: 0, el: 0, k: 1};
  const cam = {...V.overview, view: 'overview'};
  let lid = 0;
  const vis = {lid: 0, shields: 'off', dimPlates: 0, dimDecor: 0, cutAz: 0, parts: true};
  let dragging = false;

  // ------------------------------------------------------------------------------------------ quality tiers
  const EMBEDDED = window.parent !== window;
  // Embedded in the QuantumViz page the glow (bloom) is off: measured on an M1 Pro it halved the frame rate and made the page around
  // it stutter. Shadows stay on; the edges are smoothed by the canvas itself (cheap on tile-based GPUs).
  const TIERS = EMBEDDED ? [
    {samples: 0, shadow: 1024, bloom: false, pr: 1.5},
    {samples: 0, shadow: 0, bloom: false, pr: 1.25},
    {samples: 0, shadow: 0, bloom: false, pr: 1},
  ] : [
    {samples: 4, shadow: 2048, bloom: true, pr: 2},
    {samples: 2, shadow: 1024, bloom: true, pr: 1.5},
    {samples: 0, shadow: 0, bloom: false, pr: 1},
  ];
  // embedded: the resolution adapts, once a second, to keep the drawing near 60 a second (heavy views draw softer, light ones sharper)
  let dynPr = 1.25, dynAcc = 0, dynN = 0, dynT = -2;   // (no change in the first 3 s, so the opening is not interrupted by a resize)
  let tier = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 520 ? 2 : 0;
  if (capture) tier = cfg.tier ?? 0;
  let W = 1600;
  let H = 900;
  let tall = false;
  let compact = false;
  let px = 10;
  let chPx = 900;
  const fit = () => {
    W = innerWidth;
    H = innerHeight;
    tall = W / H < 1.2 || W < 860;
    compact = !tall && (W < 1380 || H < 760);
    px = tall ? clamp(W / 36, 9, 14) : compact ? clamp(Math.min(W / 118, H / 66), 8.8, 11.5) : clamp(Math.min(W / 1600, H / 900) * 10, 9, 15);
    document.documentElement.style.fontSize = `${px}px`;
    chPx = H;   // (model only: the machine has the whole frame at every shape; it used to share a tall frame with the panels)
    ui.layoutMode(tall ? 'tall' : compact ? 'compact' : 'wide', chPx);
    const prMax = clamp(devicePixelRatio || 1, 0.75, TIERS[tier].pr);
    if (EMBEDDED) dynPr = Math.min(dynPr, prMax);
    st.resize(W, chPx, EMBEDDED ? dynPr : prMax);
  };
  const applyTier = () => {
    const {pr, ...qq} = TIERS[tier];
    st.setQuality(qq);
    fit();
  };
  addEventListener('resize', fit);
  ui.setThemeVars(theme);
  st.setTheme(theme);
  applyTier();

  // ------------------------------------------------------------------------------------------ input
  const takeOver = () => {
    lastInput = now;
    if (!tour) return;
    tour = false;
    view = cam.view || 'overview';
    shields = vis.shields;
    Object.assign(off, {az: 0, el: 0, k: 1});
  };
  const startTour = () => {
    tourT0 = now;
    tour = true;
    s = 0;
    paused = false;
    Object.assign(off, {az: 0, el: 0, k: 1});
  };
  const setView = (v) => {
    view = v;
    shields = V[v].shields;
    Object.assign(off, {az: 0, el: 0, k: 1});
    if (v === 'wiring') line = 'D0';
    if (v === 'readout') line = 'ROUT';
  };
  for (const [id, b] of Object.entries(ui.viewBtns))
    b.addEventListener('click', () => {
      takeOver();
      setView(id);
    });
  ui.shSeg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    takeOver();
    shields = b.dataset.sh;
  }));
  const setTheme = (name) => {
    theme = name;
    st.setTheme(name);
    ui.setThemeVars(name);
  };
  ui.themeSeg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => setTheme(b.dataset.th)));
  ui.tourChip.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    lastInput = now;
    if (tour) takeOver();
    else startTour();
  });
  ui.playBtn.addEventListener('click', () => {
    // Stop freezes the scene exactly as it is (the tour camera included); Play carries on from there, tour and all
    lastInput = now;
    paused = !paused;
  });
  ui.rewBtn.addEventListener('click', () => {
    takeOver();
    s = 0;
  });
  ui.slider.addEventListener('input', () => {
    takeOver();
    dragging = true;
    s = +ui.slider.value;
  });
  ui.slider.addEventListener('change', () => (dragging = false));
  ui.onLine = (id) => {
    line = id;
  };
  addEventListener('pointerdown', (e) => {
    if (e.target.closest && e.target.closest('.chip')) return;
    takeOver();
  });
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    const map = {1: 'overview', 2: 'cryostat', 3: 'wiring', 4: 'readout', 5: 'chip'};
    takeOver();
    if (map[k]) setView(map[k]);
    else if (k === ' ') paused = !paused;
    else if (k === 'arrowright') s = (s + 1) % S_TOTAL;
    else if (k === 'arrowleft') s = (s - 1 + S_TOTAL) % S_TOTAL;
    else if (k === 't') setTheme(theme === 'dark' ? 'light' : 'dark');
    else if (k === 's') shields = shields === 'off' ? 'glass' : shields === 'glass' ? 'section' : 'off';
    else return;
    e.preventDefault();
  });
  let drag = null;
  ui.canvas.addEventListener('pointerdown', (e) => {
    drag = {x: e.clientX, y: e.clientY};
    ui.canvas.setPointerCapture(e.pointerId);
    ui.canvas.classList.add('drag');
  });
  ui.canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    off.az -= (e.clientX - drag.x) * 0.3;
    off.el = clamp(off.el + (e.clientY - drag.y) * 0.2, -25, 70);
    drag = {x: e.clientX, y: e.clientY};
    lastInput = now;
  });
  const endDrag = () => {
    drag = null;
    ui.canvas.classList.remove('drag');
  };
  ui.canvas.addEventListener('pointerup', endDrag);
  ui.canvas.addEventListener('pointercancel', endDrag);
  ui.canvas.addEventListener('wheel', (e) => {
    // embedded in the QuantumViz page, a plain scroll scrolls that page (the visitor must never be trapped in the model);
    // zoom is a pinch on a trackpad, or Ctrl/Cmd + scroll. On its own, the page keeps the plain scroll for zoom.
    const embedded = window.parent !== window;
    if (embedded && !e.ctrlKey && !e.metaKey) return;   // not cancelled: the browser passes it on and the page scrolls
    e.preventDefault();
    takeOver();
    off.k = clamp(off.k * Math.exp(e.deltaY * 0.0012), 0.3, 2.5);
  }, {passive: false});

  // ------------------------------------------------------------------------------------------ the frame
  let labelsOn = false, labelsView = null;   // the labels' on/off state, with hysteresis
  const camPose = {tx: 0, ty: 0, tz: 0, az: 0, el: 0, d: 1, sx: 0, sy: 0};
  const draw = (dt, snap) => {
    const S = at(s);
    if (tour) line = lineFor(S);
    // the camera goal
    let goal;
    if (tour) goal = tourCam(s);
    else {
      const v = V[view];
      goal = {...v, view};
      goal.az = v.az + off.az + (RM ? 0 : Math.sin(swayT * 0.35) * 3);
      goal.el = clamp(v.el + off.el, -10, 85);
      goal.d = v.d * off.k;
    }
    const k = snap || (tour && now - tourT0 > 1.2) ? 1 : 1 - Math.exp(-dt / (tour ? 0.25 : 0.4));
    for (const key of ['tx', 'ty', 'tz', 'el', 'dimP', 'dimD']) cam[key] += (goal[key] - cam[key]) * k;
    cam.az += wrapA(goal.az - cam.az) * k;
    cam.d = Math.exp(Math.log(cam.d) + (Math.log(goal.d) - Math.log(cam.d)) * k);
    cam.view = goal.view || view;
    const shMode = tour ? goal.shields : shields;
    const lidGoal = clamp((0.45 - cam.d) / 0.3, 0, 1);
    lid += (lidGoal - lid) * (snap ? 1 : 1 - Math.exp(-dt / 0.35));
    vis.lid = lid;
    vis.shields = shMode;
    vis.dimPlates = cam.dimP;
    vis.dimDecor = cam.dimD;
    vis.cutAz = (cam.az + 25) * D2R;
    Object.assign(camPose, {tx: cam.tx, ty: cam.ty, tz: cam.tz, az: cam.az * D2R, el: cam.el * D2R, d: cam.d * (tall && cam.d > 1 ? 0.82 : 1), sy: 0});
    st.frame(S, vis, camPose);
    // the callouts for the view being shown
    const vv = V[cam.view];
    if (labelsView !== cam.view) { labelsView = cam.view; labelsOn = false; }
    if (vv) { const lg = Math.abs(Math.log(cam.d / vv.d)), off3 = Math.hypot(cam.tx - vv.tx, cam.ty - vv.ty, cam.tz - vv.tz) / Math.max(0.2, vv.d); labelsOn = labelsOn ? lg < 0.65 && off3 < 0.4 : lg < 0.4 && off3 < 0.25; } else labelsOn = false;   // (on once arrived, off only once clearly gone)
    const near = labelsOn;
    const list = near ? CO[cam.view].slice(0, tall ? 4 : compact ? 6 : 9) : [];
    const items = list.filter(([key]) => A[key]).map(([key, name, sub]) => ({key: cam.view + key, name, sub, p: st.project(A[key])}));
    const boxL = (tall ? 1.2 : compact ? 31 : 36) * px;
    const boxR = W - (tall ? 1.2 : compact ? 33 : 38) * px;
    ui.setCallouts(items, [boxL, boxR], (tall ? 9 : 9) * px, chPx - (tall ? 2 : 10.5) * px, px);
    ui.update(S, {tour, paused, view: cam.view, shields: shMode, theme, line, dragging, snap});
    return S;
  };

  // frame-time guard: step the tier down when the page runs slow
  const perf = {n: 0, sum: 0, slow: 0, age: 0};
  let last = performance.now();
  let lastDraw = -1e9;
  let capMs = 15;   // 15: up to 60 drawn a second; 23: a steady 40 (every third frame of a 120 Hz screen) when 60 cannot be held
  const loop = (t) => {
    // the page that embeds this sets __hold while the model is off screen: nothing is drawn then
    if (window.__hold || document.hidden) { last = t; requestAnimationFrame(loop); return; }
    // at most 60 drawn frames a second: on a 120 Hz screen every other one is skipped. The machine moves slowly, and drawing it
    // 120 times a second took the whole GPU and made the page around it stutter
    if (t - lastDraw < capMs) { requestAnimationFrame(loop); return; }
    lastDraw = t;
    const dt = Math.min(0.1, Math.max(0, (t - last) / 1000));
    last = t;
    now += dt;
    if (!paused && !dragging) s += dt * speed;
    if (!paused) swayT += dt;
    if (s >= S_TOTAL) s -= S_TOTAL;
    if (!tour && !paused && now - lastInput > IDLE && !RM) startTour();   // (once stopped, it stays stopped until Play)
    draw(dt, false);
    if (EMBEDDED && !RM) {
      dynAcc += dt; dynN++; dynT += dt;
      if (dynT > 2) {
        const avg = dynAcc / dynN, top = clamp(devicePixelRatio || 1, 0.75, TIERS[tier].pr), was = dynPr;
        if (avg > 0.024 && dynPr > 0.6) dynPr = Math.max(0.6, dynPr * 0.85);
        else if (avg < 0.0185 && dynPr < top) dynPr = Math.min(top, dynPr * 1.1);
        if (dynPr !== was) st.resize(W, chPx, dynPr);
        else if (avg > 0.024 && dynPr <= 0.6 && capMs < 23) capMs = 23;   // (even at the lowest resolution 60 a second is out of reach: an even 40 looks smoother than a ragged 45)
        dynAcc = 0; dynN = 0; dynT = 0;
      }
    }
    if (tier < TIERS.length - 1) {
      perf.age += dt;
      if (perf.age > 0.8) {
        perf.sum += dt;
        perf.n++;
        if (perf.sum >= 0.6 && perf.n >= 6) {
          perf.slow = perf.sum / perf.n > 0.024 ? perf.slow + 1 : 0;
          perf.sum = 0;
          perf.n = 0;
          if (perf.slow >= 2) {
            tier++;
            applyTier();
            Object.assign(perf, {age: 0, slow: 0});
          }
        }
      }
    }
    if (!window.SIM_SHOWN) {
      window.SIM_SHOWN = true;
      dispatchEvent(new Event('simframe'));
    }
    requestAnimationFrame(loop);
  };

  // every shader compiles at once before the first frame; the shields are shown once so their programs are ready too
  const warm = async () => {
    mc.G.shields.visible = true;
    vis.shields = 'section';
    mc.update(at(0), vis);
    mc.G.shields.visible = true;
    try {
      await warmComposer(st.renderer, st.composer, st.scene, st.camera);
    } catch (e) {
      console.warn('warm-up skipped', e);
    }
  };
  if (cfg.view) setView(cfg.view);
  if (RM && !cfg.view) {
    paused = true;
    s = 31;
    tour = false;
    view = 'chip';
    shields = 'off';
  }
  window.QC = {st, ui, at, get s() { return s; }, set s(v) { s = v; }, get tier() { return tier; }, set tier(v) { tier = v; applyTier(); }, setView, setTheme, V, cam};
  if (capture) {
    // frame-accurate capture: SIM.render(t) draws the page at story time t from scratch
    warm().then(() => {
      window.SIM = {duration: S_TOTAL, fps: 30, ready: true, render: (t) => { s = t; if (cfg.view) { tour = false; view = cfg.view; shields = cfg.shields || V[cfg.view].shields; } draw(0.016, true); draw(0.016, true); }};
      window.SIM.render(0);
    });
  } else {
    warm().then(() => requestAnimationFrame((t) => { last = t; loop(t); }));
  }
}
