// Quantum-computer teardown · the math. No three.js in here: one input (story time s) and every pose and readout as a
// pure function of it, so the page, a film, and the self-test agree.
//
// WHAT IS REAL: the two-qubit state is a true statevector, evolved by exact unitaries in the rotating frame
// (a resonant Gaussian drive of area θ turns the Bloch vector by exactly θ); each qubit's Bloch vector is read from its
// reduced density matrix (so it is shorter than 1 when the qubits are entangled); readout probabilities are the Born rule.
// WHAT IS IDEALISED: the CZ is an ideal conditional phase of π on |11⟩ (no leakage, no single-qubit phases), no
// decoherence is applied (the sequence lasts ~0.2 µs against T1 ≈ 165 µs), and the transmon is a two-level system.
// TIME: the one input is story time s; τ = warp(s) is real time in ns. The slow-down factor is shown live.
import {chain, LINES, QB, SEQ, V_COAX, WARP} from './params.js';

// mulberry32: the same seed gives the same sequence (so repeat views agree)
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
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sm = (x) => {
  const k = clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
};

// ------------------------------------------------------------------------------------------------ pulses
// a truncated Gaussian: sigma = length / 4, zero at both ends, peak 1
export const gauss = (x, L) => {
  if (Math.abs(x) >= L / 2) return 0;
  const sg = L / 4;
  const e2 = Math.exp(-2);
  return (Math.exp(-(x * x) / (2 * sg * sg)) - e2) / (1 - e2);
};
const gaussArea = (L) => {
  let a = 0;
  const h = 0.01;
  for (let x = -L / 2; x < L / 2; x += h) a += gauss(x + h / 2, L) * h;
  return a;
};
export const AREA = gaussArea(QB.gate1);
/** drive Rabi rate (rad/ns) for a pulse of rotation angle theta, centred in [t0, t1] */
export const omega = (t, t0, t1, theta) => (theta * gauss(t - (t0 + t1) / 2, t1 - t0)) / gaussArea(t1 - t0);

/** pulse envelope, peak 1. w: {t0, t1, type: 0 gaussian | 1 flat with smooth edges, rise (ns)} */
export const env = (w, t) => {
  if (w.type === 0) return gauss(t - (w.t0 + w.t1) / 2, w.t1 - w.t0);
  if (t <= w.t0 || t >= w.t1) return 0;
  return sm((t - w.t0) / w.rise) * sm((w.t1 - t) / w.rise);
};

// ------------------------------------------------------------------------------------------------ the lines
export const CH = {};
for (const id of Object.keys(LINES)) CH[id] = chain(id);
export const DELAY = Object.fromEntries(Object.keys(CH).map((k) => [k, CH[k].delay])); // ns
export const D_ARRIVE = DELAY.D0; // the first drive pulse reaches the chip at τ = D_ARRIVE (chip time 0)

// when each instrument launches its pulses, in τ (the AWG is timed so every pulse reaches the chip at its chip time)
export const LAUNCH = {
  D0: [{t0: SEQ.y90.t0, t1: SEQ.y90.t1, type: 0, rise: 0}],
  D1: [{t0: SEQ.y90.t0, t1: SEQ.y90.t1, type: 0, rise: 0}, {t0: SEQ.y90b.t0, t1: SEQ.y90b.t1, type: 0, rise: 0}],
  F: [{t0: SEQ.cz.t0, t1: SEQ.cz.t1, type: 1, rise: 15}],
  RIN: [{t0: SEQ.ro.t0, t1: SEQ.ro.t1, type: 1, rise: 10}],
  // the readout light leaves the chip when the readout tone arrives, and the resonator rings up over ~2/κ ≈ 64 ns
  ROUT: [{t0: SEQ.ro.t0 + D_ARRIVE, t1: SEQ.ro.t1 + D_ARRIVE, type: 1, rise: 64}],
};

export const lineEnv = (id, mm, tau) => {
  let e = 0;
  for (const w of LAUNCH[id]) e = Math.max(e, env(w, tau - mm / V_COAX));
  return e;
};
/** the profile of the line now: [{mm, dbm}] every ~25 mm (steps drawn as vertical jumps) */
export const profile = (id, tau, floor = -140) => {
  const st = CH[id];
  const pts = [];
  for (const s of st) {
    if (s.mm1 > s.mm0) {
      const n = Math.max(2, Math.ceil((s.mm1 - s.mm0) / 40));
      for (let i = 0; i <= n; i++) {
        const mm = s.mm0 + ((s.mm1 - s.mm0) * i) / n;
        const peak = s.p0 + ((s.p1 - s.p0) * i) / n;
        const e = lineEnv(id, mm, tau);
        pts.push({mm, dbm: e > 1e-5 ? peak + 20 * Math.log10(e) : floor, peak});
      }
    } else {
      const e0 = lineEnv(id, s.mm0, tau);
      pts.push({mm: s.mm0, dbm: e0 > 1e-5 ? s.p0 + 20 * Math.log10(e0) : floor, peak: s.p0});
      pts.push({mm: s.mm0, dbm: e0 > 1e-5 ? s.p1 + 20 * Math.log10(e0) : floor, peak: s.p1});
    }
  }
  return pts;
};

// ------------------------------------------------------------------------------------------------ the two-qubit state
// amplitudes: index = 2·b1 + b0, so |q1 q0⟩; Float64Array of [re, im] pairs
const DT = 0.05;
const T_END = SEQ.y90b.t1 + 6; // after this the state is constant
const NS = Math.round(T_END / DT) + 1;
const TAB = new Float64Array(NS * 8);

const applyY = (p, k, a) => {
  const c = Math.cos(a / 2);
  const s = Math.sin(a / 2);
  for (const o of [0, 1]) {
    const i = k === 0 ? 2 * o : o; // bit k = 0
    const j = k === 0 ? 2 * o + 1 : 2 + o; // bit k = 1
    for (const q of [0, 1]) {
      const xi = p[2 * i + q];
      const xj = p[2 * j + q];
      p[2 * i + q] = c * xi - s * xj;
      p[2 * j + q] = s * xi + c * xj;
    }
  }
};
(() => {
  const p = new Float64Array(8);
  p[0] = 1;
  let vzDone = false;
  TAB.set(p, 0);
  for (let n = 1; n < NS; n++) {
    const t = (n - 0.5) * DT; // the step from (n-1)DT to n DT
    const a0 = omega(t, SEQ.y90.t0, SEQ.y90.t1, Math.PI / 2) * DT;
    if (a0) {
      applyY(p, 0, a0);
      applyY(p, 1, a0);
    }
    const a1 = omega(t, SEQ.y90b.t0, SEQ.y90b.t1, Math.PI / 2) * DT;
    if (a1) applyY(p, 1, a1);
    // the CZ: a phase on |11⟩ that grows by π over its window, smoothly
    const u0 = (t - 0.5 * DT - SEQ.cz.t0) / (SEQ.cz.t1 - SEQ.cz.t0);
    const u1 = (t + 0.5 * DT - SEQ.cz.t0) / (SEQ.cz.t1 - SEQ.cz.t0);
    const dphi = Math.PI * (sm(u1) - sm(u0));
    if (dphi) {
      const c = Math.cos(dphi);
      const s = Math.sin(dphi);
      const re = p[6];
      const im = p[7];
      p[6] = re * c - im * s;
      p[7] = re * s + im * c;
    }
    if (!vzDone && t > SEQ.vz.t) {
      // the virtual Z on q1: a frame change in software, it costs no time and no pulse
      p[4] = -p[4];
      p[5] = -p[5];
      p[6] = -p[6];
      p[7] = -p[7];
      vzDone = true;
    }
    TAB.set(p, n * 8);
  }
})();

/** the state at chip time tc (ns): Float64Array(8), normalised */
export const psiAt = (tc) => {
  const out = new Float64Array(8);
  const x = clamp(tc, 0, T_END) / DT;
  const n = Math.min(NS - 2, Math.floor(x));
  const f = x - n;
  let nm = 0;
  for (let i = 0; i < 8; i++) {
    out[i] = TAB[n * 8 + i] * (1 - f) + TAB[(n + 1) * 8 + i] * f;
    nm += out[i] * out[i];
  }
  nm = 1 / Math.sqrt(nm);
  for (let i = 0; i < 8; i++) out[i] *= nm;
  return out;
};
export const PSI_END = psiAt(T_END);
export const prob = (p, i) => p[2 * i] * p[2 * i] + p[2 * i + 1] * p[2 * i + 1];

/** reduced Bloch vector of qubit k, its length (purity measure), and P(1) */
export const bloch = (p, k) => {
  let r00 = 0;
  let r11 = 0;
  let re = 0;
  let im = 0;
  for (const o of [0, 1]) {
    const i = k === 0 ? 2 * o : o;
    const j = k === 0 ? 2 * o + 1 : 2 + o;
    r00 += p[2 * i] ** 2 + p[2 * i + 1] ** 2;
    r11 += p[2 * j] ** 2 + p[2 * j + 1] ** 2;
    // a·conj(b)
    re += p[2 * i] * p[2 * j] + p[2 * i + 1] * p[2 * j + 1];
    im += p[2 * i + 1] * p[2 * j] - p[2 * i] * p[2 * j + 1];
  }
  const x = 2 * re;
  const y = -2 * im;
  const z = r00 - r11;
  return {x, y, z, len: Math.hypot(x, y, z), p1: r11};
};

// ------------------------------------------------------------------------------------------------ readout
const qinv015 = 2.1701; // Q⁻¹(0.015): the overlap of two Gaussians that gives a 1.5 % assignment error
export const RO = (() => {
  const th = Math.PI / 4; // χ = κ/2 → the two cavity responses are 2·atan(2χ/κ) = 90° apart
  const A = 1;
  const s0 = [A * Math.cos(th), A * Math.sin(th)];
  const s1 = [A * Math.cos(th), -A * Math.sin(th)];
  const d = Math.hypot(s0[0] - s1[0], s0[1] - s1[1]);
  return {s: [s0, s1], d, sigma: d / (2 * qinv015)};
})();
const gaussPair = (r) => {
  const u = Math.max(1e-9, r());
  const v = r();
  const m = Math.sqrt(-2 * Math.log(u));
  return [m * Math.cos(2 * Math.PI * v), m * Math.sin(2 * Math.PI * v)];
};
/** drawn once, from the seed: the measured outcome (Born rule on the final state) and a cloud of 240 other shots */
export const SHOTS = (seed = 746337560) => {
  const r = rng(seed);
  const pr = [0, 1, 2, 3].map((i) => prob(PSI_END, i));
  const draw = () => {
    const u = r();
    let acc = 0;
    let idx = 3;
    for (let i = 0; i < 4; i++) {
      acc += pr[i];
      if (u < acc) {
        idx = i;
        break;
      }
    }
    return idx;
  };
  const oneShot = (idx) => {
    const bits = [idx & 1, (idx >> 1) & 1];
    return bits.map((b) => {
      const xi = gaussPair(r);
      return {b, xi};
    });
  };
  const cur = draw();
  const now = oneShot(cur);
  const cloud = [[], []];
  for (let i = 0; i < 240; i++) {
    const sh = oneShot(draw());
    for (const k of [0, 1]) {
      const m = RO.s[sh[k].b];
      cloud[k].push([m[0] + RO.sigma * sh[k].xi[0], m[1] + RO.sigma * sh[k].xi[1]]);
    }
  }
  return {idx: cur, bits: [cur & 1, (cur >> 1) & 1], now, cloud};
};
/** the running-average signal of the current shot at chip time tc: the point wanders out of the origin and settles */
export const roPoint = (shot, k, tc) => {
  const t = tc - SEQ.ro.t0;
  if (t <= 0) return {x: 0, y: 0, a: 0};
  const kap = QB.kappa;
  const abar = t < 1 ? 0 : 1 - (2 / (kap * t)) * (1 - Math.exp(-(kap * t) / 2));
  const sg = RO.sigma * Math.sqrt(QB.ro / Math.max(t, 40));
  const m = RO.s[shot.now[k].b];
  const xi = shot.now[k].xi;
  return {x: m[0] * abar + sg * xi[0], y: m[1] * abar + sg * xi[1], a: Math.min(1, t / 40)};
};
export const assigned = (shot, k) => {
  const p = roPoint(shot, k, SEQ.ro.t1);
  const d0 = Math.hypot(p.x - RO.s[0][0], p.y - RO.s[0][1]);
  const d1 = Math.hypot(p.x - RO.s[1][0], p.y - RO.s[1][1]);
  return d1 < d0 ? 1 : 0;
};

// ------------------------------------------------------------------------------------------------ time
export const warp = (s) => {
  if (s <= WARP[0][0]) return WARP[0][1];
  for (let i = 0; i < WARP.length - 1; i++) {
    const [s0, t0] = WARP[i];
    const [s1, t1] = WARP[i + 1];
    if (s <= s1) return t0 + ((t1 - t0) * (s - s0)) / (s1 - s0);
  }
  return WARP[WARP.length - 1][1];
};
export const slope = (s) => {
  for (let i = 0; i < WARP.length - 1; i++) {
    const [s0, t0] = WARP[i];
    const [s1, t1] = WARP[i + 1];
    if (s <= s1) return (t1 - t0) / (s1 - s0); // ns per second
  }
  return 0;
};

export const PHASES = [
  {id: 'idle', until: 0, text: 'Instruments armed: nothing has fired yet'},
  {id: 'fly', until: D_ARRIVE, text: 'Drive pulses leave the rack and travel down the coax'},
  {id: 'y90', until: SEQ.y90.t1, text: 'RY(π/2) on q0 and q1: q0 = H|0⟩, q1 = the first H of the CNOT'},
  {id: 'gap', until: SEQ.cz.t0, text: 'Waiting for the coupler flux pulse'},
  {id: 'cz', until: SEQ.cz.t1, text: 'CZ: a π conditional phase on |11⟩ entangles the qubits'},
  {id: 'vz', until: SEQ.y90b.t0, text: 'Virtual Z on q1: a software frame change, no pulse'},
  {id: 'y90b', until: SEQ.y90b.t1, text: 'RY(π/2) on q1 closes the CNOT: the Bell state'},
  {id: 'gap2', until: SEQ.ro.t0, text: 'Readout tone leaves the rack'},
  {id: 'ro', until: SEQ.ro.t1, text: 'Readout: 2 µs of microwave light on the resonators'},
  {id: 'done', until: 1e9, text: 'Measured: the result goes to the digitiser'},
];
export const phaseOf = (tc, tau = tc + D_ARRIVE) => (tau < 0 ? PHASES[0] : PHASES.find((p) => tc < p.until && p.id !== 'idle') || PHASES[PHASES.length - 1]);

/** everything at story time s */
export const at = (s) => {
  const tau = warp(s);
  const tc = tau - D_ARRIVE;
  const p = psiAt(tc);
  const b = [bloch(p, 0), bloch(p, 1)];
  const sl = slope(s);
  return {
    s, tau, tc, p, b,
    probs: [0, 1, 2, 3].map((i) => prob(p, i)),
    slow: sl > 1e-6 ? 1e9 / sl : Infinity, // real time is slowed by this factor
    phase: phaseOf(tc, tau),
    // how hard each qubit is being driven right now, 0..1 (the envelope), for the glow
    drive: [
      gauss(tc - (SEQ.y90.t0 + SEQ.y90.t1) / 2, SEQ.y90.t1 - SEQ.y90.t0),
      Math.max(gauss(tc - (SEQ.y90.t0 + SEQ.y90.t1) / 2, SEQ.y90.t1 - SEQ.y90.t0), gauss(tc - (SEQ.y90b.t0 + SEQ.y90b.t1) / 2, SEQ.y90b.t1 - SEQ.y90b.t0)),
    ],
    cz: tc > SEQ.cz.t0 && tc < SEQ.cz.t1 ? Math.sin((Math.PI * (tc - SEQ.cz.t0)) / (SEQ.cz.t1 - SEQ.cz.t0)) : 0,
    ro: tc > SEQ.ro.t0 && tc < SEQ.ro.t1 + 100 ? clamp((tc - SEQ.ro.t0) / 60, 0, 1) * clamp((SEQ.ro.t1 + 100 - tc) / 100, 0, 1) : 0,
  };
};
