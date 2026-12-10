// Drone NDVI teardown · the maths. One input, story time s, and every pose and number as a function of it. No three.js.
// Real flight time u = s · K. The flight: spool up, climb, fly to the first line, three survey lines with turns between them,
// return, descend, spool down. Every move speeds up and slows down along a smooth S-curve, cruising between, so speeds
// and the drone's lean follow from the path; the camera fires every DX metres along a line, which is what 75 % forward
// overlap at the footprint's along-track length requires.
import {ALT, CLIMB, DESCENT, FIELD, FWD_OVERLAP, HOME, K, SENSOR, SIDE_OVERLAP, SPEED} from './params.js';

const D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sst = (x) => {
  const u = clamp(x, 0, 1);
  return u * u * (3 - 2 * u);
};

// ------------------------------------------------------------------------------------------------ optics
export const FOOT = {
  W: 2 * ALT * Math.tan((SENSOR.fovX / 2) * D2R),   // across track (the sensor's long side), m
  L: 2 * ALT * Math.tan((SENSOR.fovY / 2) * D2R),   // along track, m
};
export const GSD = (ALT * SENSOR.pitch) / SENSOR.f;  // m per pixel
export const DX = (1 - FWD_OVERLAP) * FOOT.L;        // distance between photos along a line
export const DT_TRIG = DX / SPEED;                   // seconds between photos at cruise
export const LINE_SP = (1 - SIDE_OVERLAP) * FOOT.W;  // distance between lines
export const ndvi = (nir, red) => (nir - red) / (nir + red);

// three lines, centred on the field, enough to cover its width with the footprint
const NL = Math.max(1, Math.ceil((FIELD.h - FOOT.W) / LINE_SP) + 1);
export const LINES = Array.from({length: NL}, (_, i) => (i - (NL - 1) / 2) * LINE_SP);
const X0 = -FIELD.w / 2;
const X1 = FIELD.w / 2;

// ------------------------------------------------------------------------------------------------ the moves
// a straight move from a to b (3D): the speed rises over r s to v along a smooth S-curve (speed = v · smoothstep(t / r)),
// cruises, and falls the same way. The acceleration is then continuous, zero at both ends of each ramp, so the drone's lean
// (worked out from its acceleration) changes smoothly; with a straight-line ramp it snapped by up to 13° in one frame.
// Each ramp covers v·r/2, as the straight one did, so every move keeps its length and duration and the photo points their places.
const trap = (a, b, v, r) => {
  const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const T = L / v + r;
  const ramp = (x) => v * r * (x * x * x - (x * x * x * x) / 2);   // the distance covered in the first x·r seconds of a ramp (x in 0…1)
  const dist = (t) => (t <= 0 ? 0 : t < r ? ramp(t / r) : t < T - r ? 0.5 * v * r + v * (t - r) : t < T ? L - ramp((T - t) / r) : L);
  const rampInv = (d) => {   // x with ramp(x) = d, by bisection (ramp rises monotonically on 0…1)
    let lo = 0, hi = 1;
    for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (ramp(m) < d) lo = m; else hi = m; }
    return (lo + hi) / 2;
  };
  const tOf = (d) => {   // inverse, for the camera triggers
    if (d <= 0.5 * v * r) return r * rampInv(d);
    if (d <= L - 0.5 * v * r) return r + (d - 0.5 * v * r) / v;
    return T - r * rampInv(L - d);
  };
  return {a, b, L, T, dist, tOf};
};
const P = (x, y, z) => ({x, y, z});
const yawTo = (a, b) => Math.atan2(-(b.z - a.z), b.x - a.x);   // the model's nose is +x; yaw turns +x toward −z

const home0 = P(HOME.x, 0, HOME.z);
const homeUp = P(HOME.x, ALT, HOME.z);
const lineA = (i) => P(i % 2 ? X1 : X0, ALT, LINES[i]);
const lineB = (i) => P(i % 2 ? X0 : X1, ALT, LINES[i]);
const yStart = yawTo(homeUp, lineA(0));
const yRet = yawTo(lineB(NL - 1), homeUp);

const PH = [];
const add = (name, T, opts) => PH.push({name, T, ...opts});
add('spool up', 6, {hold: home0, spin: [0, 1], yaw: [yStart, yStart]});
add('climb', 0, {move: trap(home0, homeUp, CLIMB, 2), spin: [1, 1], yaw: [yStart, yStart]});
add('to the first line', 0, {move: trap(homeUp, lineA(0), SPEED, 2), spin: [1, 1], yaw: [yStart, 0]});
for (let i = 0; i < NL; i++) {
  const y = i % 2 ? -Math.PI : 0;   // lines alternate direction; the turns go round through +z (heading toward the next line)
  add(`survey line ${i + 1}`, 0, {move: trap(lineA(i), lineB(i), SPEED, 1.5), spin: [1, 1], yaw: [y, y], line: i});
  if (i < NL - 1) add('turn', 0, {move: trap(lineB(i), lineA(i + 1), SPEED, 2), spin: [1, 1], yaw: [y, i % 2 ? 0 : -Math.PI]});
}
const yLast = (NL - 1) % 2 ? -Math.PI : 0;
add('return', 0, {move: trap(lineB(NL - 1), homeUp, SPEED, 2), spin: [1, 1], yaw: [yLast, yRet]});
// descending, it turns back to the heading it took off with (the nearest equivalent angle), so the loop's end meets its start
const yEnd = yStart + 2 * Math.PI * Math.round((yRet - yStart) / (2 * Math.PI));
add('descend', 0, {move: trap(homeUp, home0, DESCENT, 2), spin: [1, 1], yaw: [yRet, yEnd]});
add('spool down', 6, {hold: home0, spin: [1, 0], yaw: [yEnd, yEnd]});
let acc = 0;
for (const p of PH) {
  if (p.move) p.T = p.move.T;
  p.u0 = acc;
  acc += p.T;
  p.u1 = acc;
}
export const T_REAL = acc;
export const S_TOTAL = T_REAL / K;
export const PHASES = PH.map((p) => ({name: p.name, s0: p.u0 / K, s1: p.u1 / K}));

const phaseAt = (u) => {
  let i = 0;
  while (i < PH.length - 1 && u >= PH[i + 1].u0) i++;
  return PH[i];
};
const posAt = (u) => {
  u = clamp(u, 0, T_REAL);
  const p = phaseAt(u);
  const t = u - p.u0;
  if (p.hold) return {...p.hold};
  const m = p.move;
  const k = m.L > 0 ? m.dist(t) / m.L : 1;
  return {x: m.a.x + (m.b.x - m.a.x) * k, y: m.a.y + (m.b.y - m.a.y) * k, z: m.a.z + (m.b.z - m.a.z) * k};
};

// ------------------------------------------------------------------------------------------------ the camera triggers
export const TRIG = [];
for (const p of PH) {
  if (p.line === undefined) continue;
  const m = p.move;
  for (let k = 0; k * DX <= m.L + 1e-6; k++) {
    const u = p.u0 + m.tOf(k * DX);
    const q = posAt(u);
    TRIG.push({u, s: u / K, x: q.x, z: q.z, line: p.line});
  }
}

// ------------------------------------------------------------------------------------------------ the propellers
// drawn turning 2.5 times a story second at full speed (a real prop turns ~100 times a second: a stroboscopic stand-in),
// integrated at load, and scaled so a whole loop turns them a whole number of half-turns (two blades: the loop meets itself)
const PROP_RATE = 2.5 * 2 * Math.PI / K;   // per real second
const spinAt = (u) => {
  const p = phaseAt(clamp(u, 0, T_REAL));
  const k = p.T > 0 ? (clamp(u, 0, T_REAL) - p.u0) / p.T : 1;
  return p.spin[0] + (p.spin[1] - p.spin[0]) * sst(k);
};
const NPA = 4096;
const PA = new Float64Array(NPA + 1);
for (let i = 1; i <= NPA; i++) {
  const u = (i - 0.5) * (T_REAL / NPA);
  PA[i] = PA[i - 1] + spinAt(u) * PROP_RATE * (T_REAL / NPA);
}
const PA_SCALE = (Math.round(PA[NPA] / Math.PI) * Math.PI) / PA[NPA];
const propAngleAt = (u) => {
  const f = (clamp(u, 0, T_REAL) / T_REAL) * NPA;
  const i = Math.min(NPA - 1, Math.floor(f));
  return (PA[i] + (PA[i + 1] - PA[i]) * (f - i)) * PA_SCALE;
};

// ------------------------------------------------------------------------------------------------ the state at story time s
const G = 9.81;
const DRAG = 0.346;   // per second: a lean of ≈ 10° holds 5 m/s, as a small quadcopter needs [typ]
// The lean the path asks for, worked out once at load and softened with a Gaussian of 0.45 s (real time): a real
// quadcopter cannot tip instantly (its attitude loop takes a few tenths of a second), and played at three times real speed
// an instant tip read as a twitch in the close-ups. The softening is symmetric in time (no lag): the drone starts to tip a
// moment before it accelerates, as a pilot's or autopilot's feed-forward does.
const LN = 8192, LH = T_REAL / LN;
const LFX = new Float64Array(LN + 1), LFZ = new Float64Array(LN + 1);
{
  const fx = new Float64Array(LN + 1), fz = new Float64Array(LN + 1), h = 0.05;
  for (let i = 0; i <= LN; i++) {
    const u = i * LH, pos = posAt(u), a = posAt(u - h), b = posAt(u + h);
    const vx = (b.x - a.x) / (2 * h), vz = (b.z - a.z) / (2 * h);
    fx[i] = (b.x - 2 * pos.x + a.x) / (h * h) + DRAG * vx;
    fz[i] = (b.z - 2 * pos.z + a.z) / (h * h) + DRAG * vz;
  }
  const sig = 0.45, R = Math.ceil((3 * sig) / LH), wts = [];
  let ws = 0;
  for (let k = -R; k <= R; k++) { const w = Math.exp(-0.5 * ((k * LH) / sig) ** 2); wts.push(w); ws += w; }
  for (let i = 0; i <= LN; i++) {
    let sx = 0, sz = 0;
    for (let k = -R; k <= R; k++) { const j = clamp(i + k, 0, LN), w = wts[k + R]; sx += fx[j] * w; sz += fz[j] * w; }
    LFX[i] = sx / ws;
    LFZ[i] = sz / ws;
  }
}
const leanForce = (u) => {
  const f = clamp(u, 0, T_REAL) / LH, i = Math.min(LN - 1, Math.floor(f)), k = f - i;
  return [LFX[i] + (LFX[i + 1] - LFX[i]) * k, LFZ[i] + (LFZ[i + 1] - LFZ[i]) * k];
};
export function at(s) {
  s = ((s % S_TOTAL) + S_TOTAL) % S_TOTAL;
  const u = s * K;
  const p = phaseAt(u);
  const pos = posAt(u);
  const h = 0.05;
  const a = posAt(u - h);
  const b = posAt(u + h);
  const v = {x: (b.x - a.x) / (2 * h), y: (b.y - a.y) / (2 * h), z: (b.z - a.z) / (2 * h)};
  const [fx, fz] = leanForce(u);   // (the softened lean: see above)
  const lean = Math.atan(Math.hypot(fx, fz) / G);
  const k = p.T > 0 ? (u - p.u0) / p.T : 1;
  const yaw = p.yaw[0] + (p.yaw[1] - p.yaw[0]) * sst(k);
  let n = 0;
  while (n < TRIG.length && TRIG[n].u <= u) n++;
  const last = n ? TRIG[n - 1] : null;
  return {
    s, u, pos, v, speed: Math.hypot(v.x, v.y, v.z), lean, leanDir: Math.atan2(fz, fx), yaw,
    spin: spinAt(u), propAngle: propAngleAt(u), phase: p.name, line: p.line,
    nTrig: n, lastTrigAge: last ? u - last.u : 1e9, alt: pos.y, airborne: pos.y > 0.05,
  };
}
// the planned path, sampled (for drawing), and its points' times
export const PATH = (() => {
  const pts = [];
  const N = 1400;
  for (let i = 0; i <= N; i++) {
    const u = (i / N) * T_REAL;
    const q = posAt(u);
    pts.push({u, s: u / K, ...q});
  }
  return pts;
})();
