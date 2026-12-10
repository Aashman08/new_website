// Drone NDVI teardown · the page you drive. Left alone it plays the survey flight as an auto tour; any click, drag, ctrl-wheel or
// key hands control over, 25 s of quiet hands it back. One input (story time s) drives every part and label.
// Carries every fix the user asked for on the QuantumViz sim: model only, Play / Stop that freezes everything, a plain wheel
// that scrolls the page around the embed, drawing held while off screen (window.__hold), at most 60 drawn frames a second,
// an adaptive pixel ratio, no glow, a tour edited the teardown kit's way (moving shots, quintic blends, one drift per loop).
import * as THREE from 'three';
import {warmUp} from 'teardown-kit/warm.js';
import {DT_TRIG, DX, FOOT, GSD, LINE_SP, S_TOTAL, at} from './kin.js';
import {createStage} from './stage.js';
import {CSS, createUI} from './ui.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const D2R = Math.PI / 180;
const IDLE = 25;
const wrapA = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const loadTex = (url) => new Promise((res) => new THREE.TextureLoader().load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }, undefined, () => res(new THREE.Texture())));

export async function runLive() {
  const q = new URLSearchParams(location.search);
  const capture = !!window.__CAPTURE || q.has('capture');
  const cfg = {view: null, shell: null, ...(window.__SIM_CONFIG || {})};
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const app = document.getElementById('app');
  const ui = createUI(app);
  const [rgb, ndviT] = await Promise.all([loadTex('rgb.webp'), loadTex('ndvi.webp')]);
  const st = createStage(ui.canvas, {rgb, ndvi: ndviT});
  window.__droneStage = st;   // (for measuring; nothing uses it)
  const mc = st.machine;
  const A = mc.anchors;

  // ------------------------------------------------------------------------------------------ the views
  // rel 'drone': the target rides with the drone (o is an offset from its body); rel 'field': a fixed point
  const V = {
    overview: {rel: 'drone', o: [0, -0.02, 0], az: 34, el: 22, d: 9, shell: 'solid', optics: 0},   // (low enough that the white drone stands against the black sky, the map below it)
    airframe: {rel: 'drone', o: [0, 0, 0], az: 30, el: 16, d: 0.95, shell: 'solid', optics: 0},
    payload: {rel: 'drone', o: [0, -0.095, 0], az: 30, el: 8, d: 0.36, shell: 'cutaway', optics: 0},
    optics: {rel: 'drone', o: [0, -15, 0], az: 72, el: 9, d: 78, shell: 'solid', optics: 1},
    survey: {rel: 'field', o: [0, 0, 0], az: 0, el: 84, d: 118, shell: 'solid', optics: 0.6},
  };
  const f1 = (x) => x.toFixed(1);
  const CO = {
    overview: [['drone', 'DJI Phantom 2', '350 mm across · 1.0 kg'], ['payload', 'The imaging payload', 'two cameras · two Raspberry Pis'], ['fpc', 'What the cameras see', `${f1(FOOT.W)} × ${f1(FOOT.L)} m at 30 m`, 'air'], ['home', 'Take-off point', ''], ['field', 'Ashton Prairie', 'their own orthophoto']],
    airframe: [['motor', 'Brushless motor', '2212 · 920 KV (typical)'], ['prop', '9.4-inch propeller', '9443 · self-tightening'], ['stripes', 'Red stripes mark the front', ''], ['gear', 'Landing gear', ''], ['battery', '5200 mAh · 11.1 V LiPo', '≈ 25 min hover (DJI)'], ['payload', 'The payload hangs here', '≈ 300 g: take-off limit 1.3 kg']],
    payload: [['pi1', 'Raspberry Pi 3 B+', 'runs the NIR camera · model assumed'], ['pi2', 'Raspberry Pi 3 B+', 'runs the RGB camera · model assumed'], ['camRGB', 'Pi Camera v2', 'RGB · Sony IMX219'], ['camNIR', 'Pi NoIR v2 + blue filter', 'its red channel ≈ near-infrared'], ['bank', 'USB power bank', 'powers both Pis · assumed'], ['tray', '3D-printed case', 'built by the team'], ['wires', 'Jumper wires', 'GPIO']],
    optics: [['fpc', `Footprint ${f1(FOOT.W)} × ${f1(FOOT.L)} m`, 'at 30 m (altitude assumed)', 'air'], ['gsd', `GSD ≈ ${(GSD * 100).toFixed(1)} cm per pixel`, '30 m × 1.12 µm ÷ 3.04 mm', 'air'], ['camRGB', 'RGB camera', '62.2° × 48.8° field of view'], ['camNIR', 'NoIR camera, blue filter', 'NDVI ≈ (R − B) / (R + B)'], ['ndviEq', 'NDVI = (NIR − Red) / (NIR + Red)', 'healthy ≈ 0.72 · stressed ≈ 0.14', 'air']],
    survey: [['line', 'Lawn-mower survey', `3 lines ${f1(LINE_SP)} m apart · 65 % side overlap`], ['trig', `A photo every ${f1(DX)} m`, `75 % forward overlap · every ${DT_TRIG.toFixed(2)} s at 5 m/s`], ['ndvi', 'Their NDVI map', 'revealed photo by photo'], ['drone', 'The drone', 'at 30 m (altitude assumed)', 'air'], ['home', 'Home', '']],
  };
  // the auto tour (story times from kin.PHASES: take-off at 2 s, the survey lines 8.9–29.5 s, home and down by 40.8 s)
  const SHOTS = [
    {t: 0, v: 'overview', dur: 0},
    {t: 0.1, v: 'airframe', dur: 2.4},
    {t: 5.0, v: 'payload', dur: 2.2},
    {t: 10.0, v: 'optics', dur: 2.8},
    {t: 16.0, v: 'survey', dur: 3.0},
    {t: 29.5, v: 'overview', dur: 3.5},
  ];
  const smoother = (x) => {
    const u = clamp(x, 0, 1);
    return u * u * u * (u * (u * 6 - 15) + 10);
  };
  const dronePos = new THREE.Vector3();
  const resolve = (vn, S) => {
    const v = V[vn];
    if (v.rel === 'drone') dronePos.set(S.pos.x, S.pos.y + 0.145, S.pos.z);
    else dronePos.set(0, 0, 0);
    return {tx: dronePos.x + v.o[0], ty: dronePos.y + v.o[1], tz: dronePos.z + v.o[2], az: v.az, el: v.el, d: v.d, shell: v.shell, optics: v.optics};
  };
  const lerpCam = (a, b, k) => {
    const e = smoother(k);
    const dAz = wrapA(b.az - a.az);
    const swing = Math.min(1, Math.abs(dAz) / 90);
    return {
      tx: a.tx + (b.tx - a.tx) * e, ty: a.ty + (b.ty - a.ty) * e, tz: a.tz + (b.tz - a.tz) * e,
      az: a.az + dAz * e, el: a.el + (b.el - a.el) * e,
      d: Math.exp(Math.log(a.d) + (Math.log(b.d) - Math.log(a.d)) * e) * (1 + 0.35 * swing * Math.sin(Math.PI * e)),
      optics: a.optics + (b.optics - a.optics) * e, shell: k < 0.5 ? a.shell : b.shell,
    };
  };
  const TAU = Math.PI * 2;
  const tourCam = (s, S) => {
    let i = 0;
    while (i < SHOTS.length - 1 && s >= SHOTS[i + 1].t) i++;
    const sh = SHOTS[i];
    const k = sh.dur > 0 ? clamp((s - sh.t) / sh.dur, 0, 1) : 1;
    const cam = k < 1 && i > 0 ? lerpCam(resolve(SHOTS[i - 1].v, S), resolve(sh.v, S), k) : resolve(sh.v, S);
    cam.view = k < 0.5 && i > 0 ? SHOTS[i - 1].v : sh.v;
    if (!RM) {
      const p = (TAU * s) / S_TOTAL;   // one loop is one period: the drift meets itself where the loop starts again
      cam.az += 9 * Math.sin(p) + 3 * Math.sin(3 * p + 0.7);
      cam.el += 2.5 * Math.sin(2 * p + 1.3);
      cam.d *= 1 + 0.035 * Math.sin(2 * p + 0.4);
    }
    return cam;
  };

  // ------------------------------------------------------------------------------------------ state
  let s = 0;
  let tourT0 = -1e9;
  let paused = false;
  let tour = !RM && !cfg.view;
  let view = cfg.view || 'overview';
  let shell = cfg.shell || 'solid';
  let lastInput = -1e9;
  let now = 0;
  let swayT = 0;
  const off = {az: 0, el: 0, k: 1};
  const cam = {...resolve('overview', at(0)), view: 'overview'};
  const vis = {shell: 'solid', optics: 0, camD: cam.d};

  // ------------------------------------------------------------------------------------------ quality
  const EMBEDDED = window.parent !== window;
  const TIERS = EMBEDDED ? [
    {shadow: 1024, pr: 1.5},
    {shadow: 0, pr: 1.25},
    {shadow: 0, pr: 1},
  ] : [
    {shadow: 2048, pr: 2},
    {shadow: 1024, pr: 1.5},
    {shadow: 0, pr: 1},
  ];
  let dynPr = 1.25, dynAcc = 0, dynN = 0, dynT = -2;   // (no change in the first 3 s)
  let tier = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 520 ? 2 : 0;
  if (capture) tier = cfg.tier ?? 0;
  let W = 1600;
  let H = 900;
  let tall = false;
  let compact = false;
  let px = 10;
  const fit = () => {
    W = innerWidth;
    H = innerHeight;
    tall = W / H < 1.2 || W < 860;
    compact = !tall && (W < 1380 || H < 760);
    px = tall ? clamp(W / 36, 9, 14) : compact ? clamp(Math.min(W / 118, H / 66), 8.8, 11.5) : clamp(Math.min(W / 1600, H / 900) * 10, 9, 15);
    document.documentElement.style.fontSize = `${px}px`;
    ui.layoutMode(tall ? 'tall' : compact ? 'compact' : 'wide');
    const prMax = clamp(devicePixelRatio || 1, 0.75, TIERS[tier].pr);
    if (EMBEDDED) dynPr = Math.min(dynPr, prMax);
    st.resize(W, H, EMBEDDED ? dynPr : prMax);
  };
  const applyTier = () => {
    st.setQuality({shadow: TIERS[tier].shadow});
    fit();
  };
  addEventListener('resize', fit);
  applyTier();

  // ------------------------------------------------------------------------------------------ input
  const takeOver = () => {
    lastInput = now;
    if (!tour) return;
    tour = false;
    view = cam.view || 'overview';
    shell = vis.shell;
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
    shell = V[v].shell;
    Object.assign(off, {az: 0, el: 0, k: 1});
  };
  for (const [id, b] of Object.entries(ui.viewBtns))
    b.addEventListener('click', () => {
      takeOver();
      setView(id);
    });
  ui.shSeg.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    takeOver();
    shell = b.dataset.sh;
  }));
  ui.playBtn.addEventListener('click', () => {
    // Stop freezes the scene exactly as it is (the tour camera included); Play carries on from there, tour and all
    lastInput = now;
    paused = !paused;
  });
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    const map = {1: 'overview', 2: 'airframe', 3: 'payload', 4: 'optics', 5: 'survey'};
    if (map[k]) { takeOver(); setView(map[k]); }
    else if (k === ' ') { lastInput = now; paused = !paused; }
    else if (k === 'c') { takeOver(); shell = shell === 'solid' ? 'glass' : shell === 'glass' ? 'cutaway' : 'solid'; }
    else return;
    e.preventDefault();
  });
  let drag = null;
  ui.canvas.addEventListener('pointerdown', (e) => {
    takeOver();
    drag = {x: e.clientX, y: e.clientY};
    ui.canvas.setPointerCapture(e.pointerId);
    ui.canvas.classList.add('drag');
  });
  ui.canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    off.az -= (e.clientX - drag.x) * 0.3;
    off.el = clamp(off.el + (e.clientY - drag.y) * 0.2, -20, 80);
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
    // embedded, a plain scroll scrolls the page around the model (never trapped); zoom is a pinch or Ctrl/Cmd + scroll
    if (EMBEDDED && !e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    takeOver();
    off.k = clamp(off.k * Math.exp(e.deltaY * 0.0012), 0.3, 2.5);
  }, {passive: false});

  // ------------------------------------------------------------------------------------------ the frame
  let labelsOn = false, labelsView = null;   // the labels' on/off state, with hysteresis
  const camPose = {tx: 0, ty: 0, tz: 0, az: 0, el: 0, d: 1};
  const draw = (dt, snap) => {
    const S = at(s);
    let goal;
    if (tour) goal = tourCam(s, S);
    else {
      goal = {...resolve(view, S), view};
      goal.az += off.az + (RM ? 0 : Math.sin(swayT * 0.35) * 3);
      goal.el = clamp(goal.el + off.el, -10, 88);
      goal.d *= off.k;
    }
    const k = snap || (tour && now - tourT0 > 1.2) ? 1 : 1 - Math.exp(-dt / (tour ? 0.25 : 0.4));
    for (const key of ['tx', 'ty', 'tz', 'el', 'optics']) cam[key] += (goal[key] - cam[key]) * k;
    cam.az += wrapA(goal.az - cam.az) * k;
    cam.d = Math.exp(Math.log(cam.d) + (Math.log(goal.d) - Math.log(cam.d)) * k);
    cam.view = goal.view || view;
    vis.shell = tour ? goal.shell : shell;
    vis.optics = cam.optics;
    vis.camD = cam.d;
    Object.assign(camPose, {tx: cam.tx, ty: cam.ty, tz: cam.tz, az: cam.az * D2R, el: cam.el * D2R, d: cam.d * (tall && cam.d > 0.3 ? 1.25 : 1)});
    st.frame(S, vis, camPose);
    // the labels of the view being shown, once the camera has arrived
    const vv = resolve(cam.view, S);
    const lg = Math.abs(Math.log(cam.d / vv.d)), off3 = Math.hypot(cam.tx - vv.tx, cam.ty - vv.ty, cam.tz - vv.tz) / Math.max(0.2, vv.d);
    if (labelsView !== cam.view) { labelsView = cam.view; labelsOn = false; }
    labelsOn = labelsOn ? lg < 0.7 && off3 < 0.45 : lg < 0.45 && off3 < 0.3;   // (on once arrived, off only once clearly gone: the drift no longer flicks them)
    const near = labelsOn;
    const airOK = S.airborne && S.alt > 8;
    const list = near ? CO[cam.view].filter((c) => c[3] !== 'air' || airOK).slice(0, tall ? 4 : compact ? 5 : 7) : [];
    const items = list.filter(([key]) => A[key]).map(([key, name, sub]) => ({key: cam.view + key, name, sub, p: st.project(A[key])}));
    const boxL = (tall ? 1.2 : 2.6) * px;
    const boxR = W - (tall ? 1.2 : 2.6) * px;
    ui.setCallouts(items, [boxL, boxR], (tall ? 2 : 3) * px, H - (tall ? 9 : 8) * px, px);
    ui.update({paused, view: cam.view, shell: vis.shell});
    return S;
  };

  const perf = {n: 0, sum: 0, slow: 0, age: 0};
  let last = performance.now();
  let lastDraw = -1e9;
  let capMs = 15;   // 15: up to 60 drawn a second; 23: a steady 40 when 60 cannot be held
  const loop = (t) => {
    // the page that embeds this sets __hold while the model is off screen: nothing is drawn then
    if (window.__hold || document.hidden) { last = t; requestAnimationFrame(loop); return; }
    if (t - lastDraw < capMs) { requestAnimationFrame(loop); return; }
    lastDraw = t;
    const dt = Math.min(0.1, Math.max(0, (t - last) / 1000));
    last = t;
    now += dt;
    if (!paused) s += dt;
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
        if (dynPr !== was) st.resize(W, H, dynPr);
        else if (avg > 0.024 && dynPr <= 0.6 && capMs < 23) capMs = 23;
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

  // every shader compiles at once before the first frame; the glass and cutaway looks are shown once so theirs are ready too
  const warm = async () => {
    try {
      for (const sh of ['glass', 'cutaway', 'solid']) mc.update(at(12), {shell: sh, optics: 1, camD: 50});
      await warmUp(st.renderer, st.camera, [{scene: st.scene, target: null}]);
    } catch (e) {
      console.warn('warm-up skipped', e);
    }
  };
  if (cfg.view) setView(cfg.view);
  if (RM && !cfg.view) {
    paused = true;
    s = 18;
    tour = false;
    view = 'survey';
    shell = 'solid';
  }
  window.DRONE = {st, at, get s() { return s; }, set s(v) { s = v; }, get tier() { return tier; }, set tier(v) { tier = v; applyTier(); }, setView, V, cam};
  if (capture) {
    // frame-accurate capture: SIM.render(t) draws the page at story time t from scratch
    await warm();
    window.SIM = {duration: S_TOTAL, fps: 30, ready: true, render: (t) => { s = t; if (cfg.view) { tour = false; view = cfg.view; shell = cfg.shell || V[cfg.view].shell; } draw(0.016, true); draw(0.016, true); }};
    window.SIM.render(0);
  } else {
    warm().then(() => requestAnimationFrame((t) => { last = t; loop(t); }));
  }
}
