// Quantum-computer teardown · the geometry. Built from code in metres (y up, the cryostat axis on y, the room-temperature
// flange at y = 0, the plates going down), posed by update(state): every glow comes from the same functions as the panels.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {CH, LAUNCH, env, lineEnv} from './kin.js';
import {LINES, PLATE_T, STAGES, THEMES, V_COAX} from './params.js';

const M = 0.001;
const V3 = THREE.Vector3;
const PORT_R = 0.117; // the line-of-sight ports sit on a circle (Krinner et al.: vertically aligned cutouts in every plate)
const PORT_DEG = [30, 90, 150, 210, 270, 330];
const yOf = (id) => STAGES.find((s) => s.id === id).y * M;
const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const portPos = (deg, t = 0, rho = 0) => {
  const a = (deg * Math.PI) / 180;
  const r = PORT_R + rho;
  return [r * Math.cos(a) - t * Math.sin(a), r * Math.sin(a) + t * Math.cos(a)];
};

// where each tracked line passes (x, z): the four input lines share the port at 90°, the output line goes up the port at 30°
const CELL = {
  D0: portPos(90, 0.03), // t > 0 runs toward -x at 90°
  D1: portPos(90, 0.015),
  F: portPos(90, 0),
  RIN: portPos(90, -0.015),
  ROUT: portPos(30, 0),
};
const CONN_X = {D0: -0.03, D1: -0.015, F: 0, RIN: 0.015, ROUT: 0.03}; // the connectors on the sample box
const COMP_H = {k4: 0.011, cp: 0.011, mxc: 0.011}; // half height of an attenuator barrel on a plate
const OUT_H = {cp: 0.012, k4: 0.03}; // the circulator and the HEMT on the output line
const RACK = new V3(0.46, 0.2, 0.12);
const BOX = {w: 0.09, h: 0.05, d: 0.09};
const Y_MXC = yOf('mxc');
const Y_BOX = Y_MXC - 0.006 - BOX.h / 2 - 0.004;
const Y_CHIP = Y_BOX - BOX.h / 2 + 0.012 + 0.0016 + 0.0008; // the chip's top face height (floor 12 mm, board 1.6 mm)

// ------------------------------------------------------------------------------------------------ materials
const std = (o) => new THREE.MeshStandardMaterial(o);

export function buildMachine() {
  const root = new THREE.Group();
  const T = THEMES.dark;
  const mats = {
    plate: std({color: T.plate, metalness: 1, roughness: 0.34}),
    steel: std({color: T.steel3, metalness: 1, roughness: 0.4}),
    cable: std({color: T.cable, metalness: 1, roughness: 0.35}),
    cableD: std({color: T.cableD, metalness: 1, roughness: 0.5}),
    box: std({color: T.cableD, metalness: 1, roughness: 0.4}),
    pcb: std({color: T.pcb, metalness: 0.2, roughness: 0.6, envMapIntensity: 1.6}),
    chipSub: std({color: T.chip, metalness: 0.4, roughness: 0.38, envMapIntensity: 2.0}),
    metal: std({color: T.gold, metalness: 1, roughness: 0.25}),
    shield: new THREE.MeshPhysicalMaterial({color: '#cfd6dc', metalness: 0.2, roughness: 0.15, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, clippingPlanes: []}),
    shieldRim: std({color: T.steel3, metalness: 1, roughness: 0.4, clippingPlanes: []}),
  };
  const dimmable = [mats.plate, mats.steel, mats.cableD, mats.box];
  const baseColor = new Map();
  for (const m of dimmable) baseColor.set(m, m.color.clone());
  const group = (name) => {
    const g = new THREE.Group();
    g.name = name;
    root.add(g);
    return g;
  };
  const G = {plates: group('plates'), posts: group('posts'), decor: group('decor'), lines: group('lines'), parts: group('parts'), box: group('box'), shields: group('shields'), rack: group('rack')};

  // ---------------------------------------------------------------------------------------------- plates
  const ring = (x, y, r, hole = true) => {
    const p = new THREE.Path();
    p.absarc(x, y, r, 0, Math.PI * 2, hole);
    return p;
  };
  const plateGeo = (st, i) => {
    const R = (st.D / 2) * M;
    const th = (st.id === 'rt' ? 30 : PLATE_T) * M;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, R, 0, Math.PI * 2, false);
    shape.holes.push(ring(0, 0, i === 0 ? 0.1 : i === 5 ? 0.03 : 0.04));
    for (const deg of PORT_DEG) {
      const a = (deg * Math.PI) / 180;
      const c = [Math.cos(a), -Math.sin(a)]; // shape y is -z
      const tn = [-Math.sin(a), -Math.cos(a)];
      const rd = [c[0], c[1]];
      const cx = c[0] * PORT_R;
      const cy = c[1] * PORT_R;
      const hw = 0.044;
      const hd = 0.02;
      const p = new THREE.Path();
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [cx + rd[0] * v * hd + tn[0] * u * hw, cy + rd[1] * v * hd + tn[1] * u * hw]);
      p.moveTo(...pts[0]);
      for (const q of pts.slice(1)) p.lineTo(...q);
      p.closePath();
      shape.holes.push(p);
    }
    const nl = i === 0 ? 24 : 12;
    for (let k = 0; k < nl; k++) {
      const a = ((k + 0.5) * Math.PI * 2) / nl;
      const rr = i === 0 ? 0.28 : 0.55 * R;
      shape.holes.push(ring(rr * Math.cos(a), rr * Math.sin(a), i === 0 ? 0.006 : 0.0065));
    }
    const g = new THREE.ExtrudeGeometry(shape, {depth: th, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 1, curveSegments: 56});
    g.rotateX(-Math.PI / 2);
    g.translate(0, -th / 2, 0);
    return g;
  };
  const plateMeshes = {};
  STAGES.forEach((st, i) => {
    const m = new THREE.Mesh(plateGeo(st, i), st.id === 'rt' ? mats.steel : mats.plate);
    m.position.y = st.y * M;
    m.castShadow = m.receiveShadow = true;
    m.userData.stage = st.id;
    G.plates.add(m);
    plateMeshes[st.id] = m;
  });
  // the flange's neck, with a top flange and a ring of bolts
  {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 48, 1, true), mats.steel);
    neck.position.y = 0.015 + 0.06;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 56), mats.steel);
    top.position.y = 0.015 + 0.13;
    G.plates.add(neck, top);
    const b = new THREE.CylinderGeometry(0.006, 0.006, 0.012, 10);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const bolt = new THREE.Mesh(b, mats.plate);
      bolt.position.set(0.13 * Math.cos(a), 0.015 + 0.146, 0.13 * Math.sin(a));
      G.plates.add(bolt);
    }
  }

  // ---------------------------------------------------------------------------------------------- posts and the central column
  {
    const geo = new THREE.CylinderGeometry(0.0055, 0.0055, 1, 14);
    for (let i = 0; i < 5; i++) {
      const a = STAGES[i];
      const b = STAGES[i + 1];
      const ya = a.y * M - (a.id === 'rt' ? 0.015 : PLATE_T * M / 2);
      const yb = b.y * M + PLATE_T * M / 2;
      const rp = 0.8 * (b.D / 2) * M;
      for (let k = 0; k < 6; k++) {
        const ang = (k * Math.PI) / 3; // 0°, 60°… between the ports (which sit at 30° + 60°k)
        const post = new THREE.Mesh(geo, mats.steel);
        post.scale.y = ya - yb;
        post.position.set(rp * Math.cos(ang), (ya + yb) / 2, rp * Math.sin(ang));
        post.castShadow = true;
        G.posts.add(post);
      }
      // the dilution unit: a column with a collar on every plate
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1, 24), mats.plate);
      col.scale.y = ya - yb;
      col.position.set(0, (ya + yb) / 2, 0);
      col.castShadow = true;
      G.posts.add(col);
    }
    for (const st of STAGES.slice(1)) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.008, 28), mats.plate);
      collar.position.y = st.y * M;
      G.posts.add(collar);
    }
    const mc = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.03, 28), mats.plate); // the mixing chamber itself
    mc.position.y = Y_MXC + 0.021;
    G.posts.add(mc);
  }

  // ---------------------------------------------------------------------------------------------- the decorative cable bundles
  {
    const r = rng(7);
    const ports = [150, 210, 270, 330, 30, 90];
    const used = new Set(Object.values(CELL).map((c) => `${c[0].toFixed(3)},${c[1].toFixed(3)}`));
    const perGap = Array.from({length: 5}, () => []);
    const R1 = 0.0011;
    for (const deg of ports.filter((d) => d !== 210 && d !== 330)) {
      // two ports are left empty (the pulse tubes use them in a real system)
      for (let ti = -3; ti <= 3; ti++) {
        for (let ri = -1; ri <= 1; ri++) {
          const [x, z] = portPos(deg, ti * 0.011, ri * 0.0085);
          if ([...used].some((u) => Math.hypot(x - +u.split(',')[0], z - +u.split(',')[1]) < 0.007)) continue;
          if (r() < 0.12) continue;
          for (let i = 0; i < 5; i++) {
            const a = STAGES[i];
            const b = STAGES[i + 1];
            const ya = a.y * M - (a.id === 'rt' ? 0.015 : PLATE_T * M / 2) + (i === 0 ? 0.0 : 0);
            const yb = b.y * M + PLATE_T * M / 2;
            const h = ya - yb;
            const bow = (r() - 0.5) * 0.034;
            const ang = (deg * Math.PI) / 180;
            const dx = Math.cos(ang) * bow;
            const dz = Math.sin(ang) * bow;
            const pts = [new V3(x, ya, z), new V3(x + dx * 0.2, ya - 0.12 * h, z + dz * 0.2), new V3(x + dx, (ya + yb) / 2, z + dz), new V3(x + dx * 0.2, yb + 0.12 * h, z + dz * 0.2), new V3(x, yb, z)];
            const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 14, R1, 5, false);
            perGap[i].push(tg);
          }
        }
      }
    }
    for (const list of perGap) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mats.cableD);
      mesh.castShadow = true;
      G.decor.add(mesh);
    }
  }

  // ---------------------------------------------------------------------------------------------- the rack of room-temperature instruments
  {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.17, 0.3), std({color: '#4a4e55', metalness: 0.5, roughness: 0.5}));
    body.position.set(RACK.x + 0.11, RACK.y, RACK.z + 0.06);
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.14, 0.27), mats.steel);
    face.position.set(RACK.x - 0.0, RACK.y, RACK.z + 0.06);
    G.rack.add(body, face);
    G.rack.userData.rackMat = body.material;
    mats.rack = body.material;
  }

  // ---------------------------------------------------------------------------------------------- the five tracked lines
  const lineMeshes = {};
  const partMeshes = []; // {mesh, mat, id, mm}
  const lineMaterial = (id) => {
    const m = std({color: T.cable, metalness: 1, roughness: 0.3});
    const u = {
      uTau: {value: -50},
      uV: {value: V_COAX},
      uAccent: {value: new THREE.Color(T.accent)},
      uGain: {value: 2.2},
      uWin: {value: [0, 1, 2, 3].map((i) => new THREE.Vector4(LAUNCH[id][i]?.t0 ?? 0, LAUNCH[id][i]?.t1 ?? -1, LAUNCH[id][i]?.type ?? 0, LAUNCH[id][i]?.rise ?? 1))},
    };
    m.userData.u = u;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aPhys;\nattribute float aDbm;\nvarying float vPhys;\nvarying float vDbm;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPhys = aPhys; vDbm = aDbm;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
uniform float uTau; uniform float uV; uniform float uGain; uniform vec3 uAccent; uniform vec4 uWin[4];
varying float vPhys; varying float vDbm;
float smth(float x){ x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
float envW(vec4 w, float t){
  if (w.z < 0.5) { float L = w.y - w.x; float x = t - 0.5 * (w.x + w.y); if (abs(x) >= 0.5 * L) return 0.0; float sg = L * 0.25; float e2 = exp(-2.0); return (exp(-x * x / (2.0 * sg * sg)) - e2) / (1.0 - e2); }
  if (t <= w.x || t >= w.y) return 0.0;
  return smth((t - w.x) / w.w) * smth((w.y - t) / w.w);
}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float tl = uTau - vPhys / uV; float e = 0.0;
  for (int i = 0; i < 4; i++) { if (uWin[i].y > uWin[i].x) e = max(e, envW(uWin[i], tl)); }
  float pdb = vDbm + 20.0 * log2(max(e, 1e-6)) * 0.30103;
  float b = clamp((pdb + 110.0) / 90.0, 0.0, 1.0);
  b = (e > 1e-5) ? pow(b, 0.7) : 0.0;
  totalEmissiveRadiance += uAccent * b * uGain; }`);
    };
    m.customProgramCacheKey = () => 'qcline';
    return m;
  };
  const tubeAttr = (pts, radius, v0, v1, p0, p1) => {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const len = curve.getLength();
    const tubSeg = Math.max(6, Math.ceil(len / 0.012));
    const radSeg = 8;
    const g = new THREE.TubeGeometry(curve, tubSeg, radius, radSeg, false);
    const n = (tubSeg + 1) * (radSeg + 1);
    const ph = new Float32Array(n);
    const db = new Float32Array(n);
    for (let j = 0; j <= tubSeg; j++) {
      for (let k = 0; k <= radSeg; k++) {
        ph[j * (radSeg + 1) + k] = v0 + ((v1 - v0) * j) / tubSeg;
        db[j * (radSeg + 1) + k] = p0 + ((p1 - p0) * j) / tubSeg;
      }
    }
    g.setAttribute('aPhys', new THREE.BufferAttribute(ph, 1));
    g.setAttribute('aDbm', new THREE.BufferAttribute(db, 1));
    return g;
  };
  const sBend = (x0, z0, y0, x1, z1, y1, bowX, bowZ) => {
    const h = y0 - y1;
    return [new V3(x0, y0, z0), new V3(x0 + bowX * 0.25, y0 - 0.14 * h, z0 + bowZ * 0.25), new V3((x0 + x1) / 2 + bowX, (y0 + y1) / 2, (z0 + z1) / 2 + bowZ), new V3(x1 + bowX * 0.25, y1 + 0.14 * h, z1 + bowZ * 0.25), new V3(x1, y1, z1)];
  };
  const RADIUS = 0.0022; // the drive lines are drawn twice their real 2.2 mm diameter [assumed]
  const lineY = {}; // id -> [{mm, y}] for the camera and the pulse position
  const anchors = {};

  for (const id of Object.keys(LINES)) {
    const steps = CH[id];
    const out = !!LINES[id].out;
    const [cx, cz] = CELL[id];
    const geos = [];
    const bow = ((['D0', 'D1', 'F', 'RIN', 'ROUT'].indexOf(id)) % 2 ? 1 : -1) * 0.012;
    const ang = id === 'ROUT' ? (30 * Math.PI) / 180 : (90 * Math.PI) / 180;
    const bx = Math.cos(ang) * bow;
    const bz = Math.sin(ang) * bow;
    const mkPart = (pl, kind) => {
      // a barrel (attenuator) or a box (isolator, TWPA, circulator, HEMT, filter) the tube runs through
      const mat = std({color: T.cable, metalness: 1, roughness: 0.32, emissive: new THREE.Color(T.accent), emissiveIntensity: 0});
      return mat;
    };
    let yTrack = []; // for the camera
    // the y levels of the corridor for this line
    const half = (plate) => (out ? OUT_H[plate] || 0 : COMP_H[plate] || 0);
    const hasPart = (plate) => steps.some((s) => s.kind === 'part' && s.plate === plate);
    const yPlate = (plate) => (plate === 'rt' ? 0.015 : yOf(plate));
    for (let si = 0; si < steps.length; si++) {
      const s = steps[si];
      let pts = null;
      if (s.kind === 'rtcable') {
        // rack ↔ flange
        const rc = out
          ? [new V3(cx, 0.015, cz), new V3(cx, 0.2, cz + 0.02), new V3(RACK.x * 0.5, 0.3, RACK.z * 0.8), new V3(RACK.x, RACK.y + 0.03 * 2, RACK.z + 0.06)]
          : [new V3(RACK.x, RACK.y + 0.03 * ({D0: 0, D1: 1, F: 2, RIN: 3}[id] - 1.5), RACK.z + 0.06), new V3(RACK.x * 0.5, 0.3, RACK.z * 0.8), new V3(cx, 0.2, cz + 0.02), new V3(cx, 0.015, cz)];
        pts = rc;
      } else if (s.kind === 'cable' && (s.from === 'chip' || s.to === 'chip')) {
        pts = null; // the jumpers are built below with the sample box connectors
      } else if (s.kind === 'cable' && out && s.from === 'mxc') {
        pts = null; // the output line's first cable leaves the run on the plate: built below
      } else if (s.kind === 'cable') {
        const a = s.from;
        const b = s.to;
        const ya = yPlate(a);
        const yb = yPlate(b);
        const down = ya > yb;
        const ysA = out && a === 'mxc' && si <= 5 ? Y_MXC + 0.014 : ya + (down ? -half(a) : half(a)) * (hasPart(a) ? 1 : 0);
        const yeB = yb + (down ? half(b) : -half(b)) * (hasPart(b) ? 1 : 0);
        const x0 = out && a === 'mxc' ? cx : cx;
        pts = sBend(cx, cz, ysA, cx, cz, yeB, bx, bz);
      } else if (s.kind === 'part') {
        const plate = s.plate;
        const yc = yPlate(plate);
        if (out && plate === 'mxc') continue; // the four parts on the plate: built below as one run
        if (plate === 'rt') continue; // the room-temperature amplifier lives in the rack
        const h = half(plate);
        pts = out ? [new V3(cx, yc - h, cz), new V3(cx, yc + h, cz)] : [new V3(cx, yc + h, cz), new V3(cx, yc - h, cz)];
        // the component body
        const mat = mkPart();
        const isBox = out;
        const size = out ? (plate === 'k4' ? [0.034, 2 * h, 0.022] : [0.022, 2 * h, 0.022]) : null;
        const body = isBox ? new THREE.Mesh(new THREE.BoxGeometry(...size), mat) : new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 2 * h, 16), mat);
        body.position.set(cx, yc, cz);
        body.castShadow = true;
        G.parts.add(body);
        partMeshes.push({mat, id, mm: s.mm0, name: s.name, plate});
        const key = `${id}:${s.name}:${plate}`;
        anchors[key] = new V3(cx, yc, cz);
      }
      if (pts) {
        geos.push(tubeAttr(pts, RADIUS, s.mm0, s.mm1, s.p0, s.p1));
        lineY[id] = lineY[id] || [];
        const yA = pts[0].y;
        const yB = pts[pts.length - 1].y;
        lineY[id].push({mm0: s.mm0, mm1: s.mm1, y0: yA, y1: yB});
      }
    }
    if (id === 'ROUT') {
      // the chip → the mixing-chamber plate: the jumper, then the run along the plate through isolator, TWPA, isolator, filter
      const x0 = CONN_X.ROUT;
      const jump = [new V3(x0, Y_BOX, 0.062), new V3(x0, Y_BOX + 0.002, 0.08), new V3(x0, Y_MXC - 0.03, 0.1), new V3(x0, Y_MXC - 0.004, PORT_R), new V3(x0, Y_MXC + 0.014, PORT_R)];
      // (the jumper is the first step of the chain: 'part' steps with mm 0 follow)
      const jmp = steps.find((s) => s.kind === 'cable' && s.from === 'chip');
      geos.push(tubeAttr(jump, RADIUS, jmp.mm0, jmp.mm1, jmp.p0, jmp.p0));
      const special = [{mm0: jmp.mm0, mm1: jmp.mm1, y0: Y_BOX, y1: Y_MXC + 0.014}];
      // the arc above the plate
      const aStart = Math.atan2(PORT_R, x0);
      const aEnd = (30 * Math.PI) / 180;
      const rr = 0.127;
      const arc = (u) => {
        const a = aStart + (aEnd - aStart) * u;
        return new V3(rr * Math.cos(a), Y_MXC + 0.014, rr * Math.sin(a));
      };
      const mxcParts = steps.filter((s) => s.kind === 'part' && s.plate === 'mxc');
      const centres = [0.13, 0.38, 0.62, 0.87];
      mxcParts.forEach((s, k) => {
        const u0 = k / 4;
        const u1 = (k + 1) / 4;
        const pts = [];
        for (let q = 0; q <= 8; q++) pts.push(arc(u0 + ((u1 - u0) * q) / 8));
        geos.push(tubeAttr(pts, RADIUS, s.mm0, s.mm1, s.p0, s.p1));
        const mat = mkPart();
        const c = arc(centres[k]);
        const a = aStart + (aEnd - aStart) * centres[k];
        const wide = k === 1 ? 0.03 : 0.022;
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, wide), mat);
        body.position.copy(c);
        body.rotation.y = -a + Math.PI / 2 * 0 + Math.PI;
        body.castShadow = true;
        G.parts.add(body);
        partMeshes.push({mat, id, mm: s.mm0, name: s.name, plate: 'mxc'});
        anchors[`ROUT:${s.name}:mxc:${k}`] = c.clone();
        special.push({mm0: s.mm0, mm1: s.mm1, y0: Y_MXC + 0.014, y1: Y_MXC + 0.014});
      });
      const cabIdx = steps.findIndex((s) => s.kind === 'cable' && s.from === 'mxc');
      const cab = steps[cabIdx];
      const yTop = yOf('cp') - OUT_H.cp;
      geos.push(tubeAttr(sBend(cx, cz, Y_MXC + 0.014, cx, cz, yTop, bx, bz), RADIUS, cab.mm0, cab.mm1, cab.p0, cab.p1));
      special.push({mm0: cab.mm0, mm1: cab.mm1, y0: Y_MXC + 0.014, y1: yTop});
      lineY.ROUT = [...special, ...(lineY.ROUT || [])];
    }
    if (id !== 'ROUT') {
      // the last step: the jumper from the mixing-chamber plate to the sample box connector
      const x0 = CONN_X[id];
      const jmp = steps[steps.length - 1];
      const yStart = hasPart('mxc') ? Y_MXC - COMP_H.mxc : Y_MXC;
      const jump = [new V3(cx, yStart, cz), new V3(cx, Y_MXC - 0.03, 0.1), new V3(x0, Y_BOX + 0.002, 0.08), new V3(x0, Y_BOX, 0.062)];
      geos.push(tubeAttr(jump, RADIUS, jmp.mm0, jmp.mm1, jmp.p0, jmp.p0));
      lineY[id] = lineY[id] || [];
      lineY[id].push({mm0: jmp.mm0, mm1: jmp.mm1, y0: yStart, y1: Y_BOX});
    }
    const mat = lineMaterial(id);
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
    mesh.castShadow = true;
    G.lines.add(mesh);
    lineMeshes[id] = mesh;
  }
  // the camera follows a pulse: the height at physical distance mm along a line
  const yAlong = (id, mm) => {
    const L = lineY[id];
    if (!L) return Y_MXC;
    for (const s of L) if (mm <= s.mm1 && mm >= s.mm0) return s.y0 + (s.y1 - s.y0) * (s.mm1 > s.mm0 ? (mm - s.mm0) / (s.mm1 - s.mm0) : 0);
    return mm < L[0].mm0 ? L[0].y0 : L[L.length - 1].y1;
  };

  // ---------------------------------------------------------------------------------------------- the sample box and the chip
  const chipMats = {
    q: [0, 1].map(() => std({color: '#d8c9a0', metalness: 1, roughness: 0.3, emissive: new THREE.Color(T.accent), emissiveIntensity: 0})),
    qIdle: std({color: '#d9c997', metalness: 0.55, roughness: 0.5}),
    coup: std({color: '#d8c9a0', metalness: 1, roughness: 0.3, emissive: new THREE.Color(T.accent), emissiveIntensity: 0}),
    coupIdle: std({color: '#c9b98a', metalness: 0.55, roughness: 0.5}),
    res: [0, 1].map(() => std({color: '#c8d6e0', metalness: 1, roughness: 0.3, emissive: new THREE.Color(T.steel), emissiveIntensity: 0})),
    resIdle: std({color: '#a9bccb', metalness: 0.55, roughness: 0.5}),
    feed: std({color: '#c8d6e0', metalness: 1, roughness: 0.3, emissive: new THREE.Color(T.steel), emissiveIntensity: 0}),
  };
  const boxGroup = new THREE.Group();
  boxGroup.position.set(0, Y_BOX, 0);
  G.box.add(boxGroup);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(BOX.w + 0.004, 0.006, BOX.d + 0.004), mats.box);
  lid.castShadow = true;
  {
    const walls = (G.box.userData.walls = []);
    const wall = (w, h, d, x, y, z, isWall) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.box);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      boxGroup.add(m);
      if (isWall) walls.push({m, h, y0: -BOX.h / 2 + 0.012});
    };
    const hh = BOX.h / 2;
    wall(BOX.w, 0.012, BOX.d, 0, -hh + 0.006, 0); // floor
    const t = 0.008;
    wall(BOX.w, BOX.h - 0.012, t, 0, 0.006, BOX.d / 2 - t / 2, true);
    wall(BOX.w, BOX.h - 0.012, t, 0, 0.006, -BOX.d / 2 + t / 2, true);
    wall(t, BOX.h - 0.012, BOX.d - 2 * t, BOX.w / 2 - t / 2, 0.006, 0, true);
    wall(t, BOX.h - 0.012, BOX.d - 2 * t, -BOX.w / 2 + t / 2, 0.006, 0, true);
    lid.position.set(0, hh + 0.003, 0);
    boxGroup.add(lid);
    // connectors: the five tracked ones on the front wall, a few more around the box
    const sma = new THREE.CylinderGeometry(0.0045, 0.0045, 0.012, 14);
    const put = (x, z, rotY) => {
      const c = new THREE.Mesh(sma, mats.metal);
      c.rotation.set(Math.PI / 2, 0, 0);
      c.position.set(x, 0, z);
      c.rotation.y = rotY;
      boxGroup.add(c);
    };
    for (const id of Object.keys(CONN_X)) put(CONN_X[id], BOX.d / 2 + 0.006, 0);
    for (const x of [-0.03, -0.015, 0, 0.015, 0.03]) put(x, -BOX.d / 2 - 0.006, 0);
    // the board and the chip
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.0016, 0.074), mats.pcb);
    pcb.position.set(0, -hh + 0.012 + 0.0008, 0);
    pcb.receiveShadow = true;
    boxGroup.add(pcb);
    // traces from the connectors to the chip, thin gold ribbons
    const ribGeos = [];
    const rib = (a, b, w) => {
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      const g = new THREE.BoxGeometry(len, 0.00012, w);
      g.rotateY(-Math.atan2(dz, dx));
      g.translate((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
      return g;
    };
    const yb = -hh + 0.012 + 0.0016 + 0.00006;
    for (const id of Object.keys(CONN_X)) {
      const g1 = rib([CONN_X[id], BOX.d / 2 - 0.008], [CONN_X[id] * 0.55, 0.026], 0.0009);
      const g2 = rib([CONN_X[id] * 0.55, 0.026], [CONN_X[id] * 0.28, 0.0075], 0.0009);
      g1.translate(0, yb, 0);
      g2.translate(0, yb, 0);
      ribGeos.push(g1, g2);
    }
    const traceMesh = new THREE.Mesh(mergeGeometries(ribGeos), mats.metal);
    boxGroup.add(traceMesh);
  }
  // the chip: a 12 mm silicon die with nine transmons in a 3×3 lattice, tunable couplers between neighbours, one readout
  // resonator per qubit (a meander) coupled to a feedline along the top of the die
  const chip = new THREE.Group();
  chip.position.set(0, Y_CHIP - Y_BOX, 0);
  boxGroup.add(chip);
  {
    const die = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.0008, 0.014), mats.chipSub);
    die.position.y = -0.0004;
    die.receiveShadow = true;
    chip.add(die);
    const bucket = {q0: [], q1: [], qI: [], c01: [], cI: [], r0: [], r1: [], rI: [], feed: []};
    const bx = (w, d, x, z, h = 0.00018) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, h / 2, z);
      return g;
    };
    const P = 0.0033; // lattice pitch
    const pos = (i, j) => [(i - 1) * P, (j - 1) * P - 0.0004];
    const idx = (i, j) => i * 3 + j;
    const ACT = [idx(1, 1), idx(2, 1)]; // q0 = centre, q1 = its neighbour on +x
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const [x, z] = pos(i, j);
        const k = idx(i, j);
        const b = k === ACT[0] ? bucket.q0 : k === ACT[1] ? bucket.q1 : bucket.qI;
        // two pads with the junction gap between them
        b.push(bx(0.0009, 0.0004, x - 0.0006, z), bx(0.0009, 0.0004, x + 0.0006, z));
        b.push(bx(0.0002, 0.00008, x, z, 0.00022)); // the junction
        // the readout resonator: a meander above the qubit
        const rb = k === ACT[0] ? bucket.r0 : k === ACT[1] ? bucket.r1 : bucket.rI;
        const z0 = z + 0.0012;
        for (let m = 0; m < 5; m++) rb.push(bx(0.0011, 0.00006, x, z0 + m * 0.00016));
        for (let m = 0; m < 4; m++) rb.push(bx(0.00006, 0.00016, x + (m % 2 ? -0.00052 : 0.00052), z0 + 0.00008 + m * 0.00016));
        rb.push(bx(0.00006, 0.0006, x + 0.00052, z0 + 0.0012 + 0.0003)); // up to the feedline
        // the drive line (a short trace toward the die edge)
        bucket.qI.push(bx(0.00008, 0.0016, x, z - 0.0014 - 0.0006));
      }
    }
    // couplers between neighbouring qubits
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        for (const [di, dj] of [[1, 0], [0, 1]]) {
          if (i + di > 2 || j + dj > 2) continue;
          const [x0, z0] = pos(i, j);
          const [x1, z1] = pos(i + di, j + dj);
          const active = (idx(i, j) === ACT[0] && idx(i + di, j + dj) === ACT[1]) || (idx(i, j) === ACT[1] && idx(i + di, j + dj) === ACT[0]);
          (active ? bucket.c01 : bucket.cI).push(bx(0.00045, 0.00045, (x0 + x1) / 2, (z0 + z1) / 2, 0.0002));
        }
      }
    }
    // the feedline: a straight trace across the die, with a pad at each end
    bucket.feed.push(bx(0.0136, 0.00022, 0, pos(0, 2)[1] + 0.0033));
    bucket.feed.push(bx(0.0005, 0.0006, -0.0066, pos(0, 2)[1] + 0.0033), bx(0.0005, 0.0006, 0.0066, pos(0, 2)[1] + 0.0033));
    const add = (arr, mat) => {
      if (!arr.length) return null;
      const m = new THREE.Mesh(mergeGeometries(arr), mat);
      chip.add(m);
      return m;
    };
    add(bucket.q0, chipMats.q[0]);
    add(bucket.q1, chipMats.q[1]);
    add(bucket.qI, chipMats.qIdle);
    add(bucket.c01, chipMats.coup);
    add(bucket.cI, chipMats.coupIdle);
    add(bucket.r0, chipMats.res[0]);
    add(bucket.r1, chipMats.res[1]);
    add(bucket.rI, chipMats.resIdle);
    add(bucket.feed, chipMats.feed);
    const q0p = pos(...[1, 1]);
    const q1p = pos(...[2, 1]);
    const cp01 = [(q0p[0] + q1p[0]) / 2, (q0p[1] + q1p[1]) / 2];
    chip.userData.pts = {
      q0: new V3(q0p[0], 0.0004, q0p[1]),
      q1: new V3(q1p[0], 0.0004, q1p[1]),
      coupler: new V3(cp01[0], 0.0004, cp01[1]),
      resonator: new V3(q0p[0], 0.0004, q0p[1] + 0.0022),
      feedline: new V3(-0.0045, 0.0004, pos(0, 2)[1] + 0.0033),
      qIdle: new V3(pos(0, 0)[0], 0.0004, pos(0, 0)[1]),
    };
  }
  // the world position of the chip's points of interest
  const chipWorld = (key) => {
    const v = chip.userData.pts[key].clone();
    v.add(chip.position).add(boxGroup.position);
    return v;
  };
  const chipCentre = chipWorld('q0').lerp(chipWorld('q1'), 0.5);

  // ---------------------------------------------------------------------------------------------- the shields
  const shieldSpec = [
    {id: 'ovc', R: 0.35, from: 0.0, to: Y_MXC - 0.32, rim: 0.004, label: 'Outer vacuum can'},
    {id: 'k50', R: 0.285, from: yOf('k50'), to: Y_MXC - 0.27, label: '50 K shield'},
    {id: 'k4', R: 0.255, from: yOf('k4'), to: Y_MXC - 0.235, label: '4 K shield'},
    {id: 'mxc', R: 0.17, from: Y_MXC, to: Y_MXC - 0.2, label: 'Mixing-chamber shield'},
  ];
  const shieldMeshes = [];
  for (const sp of shieldSpec) {
    const h = sp.from - sp.to;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(sp.R, sp.R, h, 72, 1, true), mats.shield);
    cyl.position.y = (sp.from + sp.to) / 2;
    cyl.renderOrder = 5;
    const cap = new THREE.Mesh(new THREE.CircleGeometry(sp.R, 72), mats.shield);
    cap.rotation.x = Math.PI / 2;
    cap.position.y = sp.to;
    cap.renderOrder = 5;
    const edge = new THREE.Mesh(new THREE.TorusGeometry(sp.R, 0.0028, 8, 96), mats.shieldRim);
    edge.rotation.x = Math.PI / 2;
    edge.position.y = sp.to;
    const edgeTop = edge.clone();
    edgeTop.position.y = sp.from;
    G.shields.add(cyl, cap, edge, edgeTop);
    shieldMeshes.push(cyl, cap, edge, edgeTop);
  }
  const clipPlane = new THREE.Plane(new V3(0, 0, -1), 0);
  mats.shield.clippingPlanes = [clipPlane];
  mats.shieldRim.clippingPlanes = [clipPlane];

  // ---------------------------------------------------------------------------------------------- anchors for the callouts
  const A = (name, v) => (anchors[name] = v);
  A('rack', new V3(RACK.x + 0.11, RACK.y + 0.085, RACK.z + 0.06));
  A('flange', new V3(0.3, 0.0, 0.0));
  A('p:k50', new V3(-0.27, yOf('k50'), 0.02));
  A('p:k4', new V3(-0.24, yOf('k4'), 0.03));
  A('p:still', new V3(-0.21, yOf('still'), 0.03));
  A('p:cp', new V3(-0.18, yOf('cp'), 0.03));
  A('p:mxc', new V3(-0.14, yOf('mxc'), 0.03));
  A('column', new V3(-0.026, (yOf('k50') + yOf('k4')) / 2, 0.0));
  A('bundle', new V3(0.0, (yOf('k4') + yOf('still')) / 2, PORT_R + 0.01));
  A('sample', new V3(0.0, Y_BOX, BOX.d / 2));
  A('shield:k4', new V3(0.255, yOf('still'), 0.0));
  A('shield:k50', new V3(-0.285, yOf('k4'), 0.0));
  A('shield:ovc', new V3(0.35, yOf('k50'), 0.0));
  const att = (id, plate) => anchors[`${id}:${LINES[id].parts.find((p) => p.at === plate)?.name}:${plate}`];
  A('att:k4', att('D0', 'k4'));
  A('att:cp', att('D0', 'cp'));
  A('att:mxc', att('D0', 'mxc'));
  A('hemt', anchors['ROUT:HEMT (38 dB gain):k4']);
  A('circ', anchors['ROUT:Circulator:cp']);
  A('twpa', anchors['ROUT:TWPA (20 dB gain):mxc:1']);
  A('iso', anchors['ROUT:Isolator:mxc:0']);
  A('filter', anchors['ROUT:Band-pass filter:mxc:3']);
  A('chip:q0', chipWorld('q0'));
  A('chip:q1', chipWorld('q1'));
  A('chip:coupler', chipWorld('coupler'));
  A('chip:res', chipWorld('resonator'));
  A('chip:feed', chipWorld('feedline'));
  A('chip:idle', chipWorld('qIdle'));

  // ---------------------------------------------------------------------------------------------- theme and update
  const bgNow = new THREE.Color('#000');
  const setTheme = (name) => {
    const t = THEMES[name];
    mats.plate.color.set(t.plate);
    mats.plate.roughness = t.plateRough;
    mats.steel.color.set(t.steel3);
    mats.cable.color.set(t.cable);
    mats.cableD.color.set(t.cableD);
    mats.box.color.set(t.cableD);
    mats.pcb.color.set(t.pcb);
    mats.chipSub.color.set(t.chip);
    mats.metal.color.set(t.gold);
    mats.shield.opacity = t.glass;
    mats.shield.color.set(name === 'dark' ? '#cfd6dc' : '#6a7886');
    mats.shieldRim.color.set(t.steel3);
    for (const m of Object.values(lineMeshes)) {
      m.material.color.set(t.cable);
      m.material.userData.u.uAccent.value.set(t.accent);
    }
    for (const p of partMeshes) {
      p.mat.color.set(t.cable);
      p.mat.emissive.set(t.accent);
    }
    for (const m of chipMats.q) m.emissive.set(t.accent);
    chipMats.coup.emissive.set(t.accent);
    for (const m of chipMats.res) m.emissive.set(t.steel);
    chipMats.feed.emissive.set(t.steel);
    mats.rack.color.set(name === 'dark' ? '#4a4e55' : '#59606a');
    for (const m of dimmable) baseColor.set(m, m.color.clone());
    bgNow.set(t.bg);
  };
  setTheme('dark');

  const upd = {tmp: new THREE.Color()};
  const update = (S, vis) => {
    // the pulses in the lines
    for (const id of Object.keys(lineMeshes)) lineMeshes[id].material.userData.u.uTau.value = S.tau;
    // the parts glow when a pulse passes them
    for (const p of partMeshes) {
      const e = lineEnv(p.id, p.mm, S.tau);
      p.mat.emissiveIntensity = e > 1e-4 ? 0.2 + 2.2 * e : 0;
    }
    // the chip: a qubit glows with how hard it is driven and with its excited-state population
    chipMats.q[0].emissiveIntensity = 0.05 + 0.5 * S.b[0].p1 + 2.2 * S.drive[0];
    chipMats.q[1].emissiveIntensity = 0.05 + 0.5 * S.b[1].p1 + 2.2 * S.drive[1];
    chipMats.coup.emissiveIntensity = 2.4 * S.cz;
    chipMats.res[0].emissiveIntensity = 1.8 * S.ro;
    chipMats.res[1].emissiveIntensity = 1.8 * S.ro;
    chipMats.feed.emissiveIntensity = 1.8 * S.ro;
    // the lid lifts for the chip view
    lid.position.y = BOX.h / 2 + 0.003 + vis.lid * 0.02;
    lid.position.x = -vis.lid * 0.13;
    for (const w of G.box.userData.walls) {
      const k = 1 - 0.62 * vis.lid;
      w.m.scale.y = k;
      w.m.position.y = w.y0 + (w.h * k) / 2;
    }
    // shields
    G.shields.visible = vis.shields !== 'off';
    for (const m of shieldMeshes) m.visible = vis.shields !== 'off';
    mats.shield.clippingPlanes = vis.shields === 'section' ? [clipPlane] : [];
    mats.shieldRim.clippingPlanes = vis.shields === 'section' ? [clipPlane] : [];
    clipPlane.normal.set(-Math.sin(vis.cutAz), 0, -Math.cos(vis.cutAz));
    // dimming what is not the subject: a colour fade toward the ground, no transparency
    for (const m of dimmable) {
      const k = m === mats.plate ? vis.dimPlates : m === mats.cableD ? vis.dimDecor : m === mats.steel ? vis.dimPlates * 0.6 : vis.dimPlates * 0.5;
      upd.tmp.copy(baseColor.get(m)).lerp(bgNow, k);
      m.color.copy(upd.tmp);
    }
    G.parts.visible = vis.parts !== false;
  };

  const chipPlace = {centre: chipCentre, chip, boxGroup};
  return {root, update, setTheme, anchors, yAlong, chipCentre, chipWorld, mats, lineMeshes, G, plateMeshes, Y_MXC, Y_BOX, RACK, BOX, partMeshes};
}
