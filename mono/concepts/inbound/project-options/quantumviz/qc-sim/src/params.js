// Quantum-computer teardown · the one parameter block. Everything the geometry, the physics, the panels and the
// dBm chart need comes from here, so nothing on screen can disagree with anything else.
// Units: lengths mm (the scene is built in metres: M = mm * 0.001), time ns, frequency GHz, power dBm.
//
// Each constant carries a tag:  [src] taken from a source   [typ] typical for IBM-class machines   [asm] assumed here
// This is a GENERIC IBM-STYLE superconducting (transmon) system. It is not any specific IBM machine.

export const SOURCES = [
  {k: 'Stage temperatures', tag: 'typ', v: '300 K · ≈50 K · ≈4 K · still ≈0.9 K · cold plate ≈100 mK · mixing chamber ≈10 mK', s: 'arXiv 2608.00990; measured on one Bluefors XLD400: 35 K, 2.85 K, 882 mK, 82 mK, 6 mK (Krinner et al., arXiv 1806.07862, Table 1)'},
  {k: 'Cable length between stages', tag: 'src', v: 'RT→50 K 200 · 50 K→4 K 290 · 4 K→still 250 · still→CP 170 · CP→MXC 140 mm', s: 'Krinner et al., arXiv 1806.07862, Table 1 (used here as the plate spacing: bends make the true spacing a little smaller)'},
  {k: 'Drive-line attenuation', tag: 'src', v: '20 dB at 4 K, cold plate and mixing chamber = 60 dB', s: 'Krinner et al., §3.2 (the same 20/20/20 dB split for the readout input)'},
  {k: 'Cable loss', tag: 'src', v: '≈ 9 dB per line over the 1.05 m of cryostat cable (spread by length)', s: 'Krinner et al., §3.2 (the split between segments is assumed, in proportion to length)'},
  {k: 'Mixing-chamber flange', tag: 'src', v: 'Ø 294 mm (Bluefors LD) · Ø 500 mm (Bluefors XLD)', s: 'bluefors.com product pages. The tier diameters in between are an assumed taper'},
  {k: 'Transmon', tag: 'typ', v: 'f01 ≈ 4.97 GHz · anharmonicity ≈ −0.34 GHz · T1 ≈ 165 µs · T2 ≈ 140 µs', s: 'IBM QPU information (docs.quantum.ibm.com/guides/qpu-information); older-device anharmonicity'},
  {k: 'Gates and readout', tag: 'typ', v: '1-qubit gate ≈ 32 ns · CZ ≈ 100 ns (88–104) · readout ≈ 2 µs · assignment error ≈ 1.5 %', s: 'IBM QPU information. IBM’s native gates are √X, RZ (virtual) and CZ/ECR: H is built from them'},
  {k: 'Readout chip power', tag: 'src', v: 'below ≈ −100 dBm at the chip', s: 'Krinner et al. and the readout papers listed in the brief'},
  {k: 'Readout chain', tag: 'src', v: 'isolators either side of a TWPA at the mixing chamber · filter · HEMT at 4 K · room-temperature amplifier', s: 'Krinner et al., §3.4; gains and losses of each part are typical values (assumed)'},
  {k: 'Readout resonator', tag: 'asm', v: '7.0 GHz · κ/2π = 5 MHz · χ = κ/2 (the optimum: the two states are 90° apart)', s: 'typical, not confirmed for any machine'},
  {k: 'Second qubit frequency', tag: 'asm', v: '4.872 GHz', s: 'assumed (the two neighbours are detuned)'},
  {k: 'Room-temperature power', tag: 'asm', v: 'drive −20 dBm, readout −30 dBm at the instrument', s: 'chosen so the chip sees about −90 dBm and −100 dBm after the 70 dB of the line'},
  {k: 'Plate diameters, thickness, parts', tag: 'asm', v: 'taper 600 → 294 mm, 12 mm plates, part sizes', s: 'drawn to the look of the user’s reference photo; labelled assumed'},
  {k: 'CZ model', tag: 'asm', v: 'an ideal conditional phase of π on |11⟩ over 100 ns', s: 'a real CZ is an adiabatic swing through the |11⟩–|02⟩ avoided crossing; leakage and single-qubit phases are not modelled'},
  {k: 'Drawing', tag: 'asm', v: 'tracked lines drawn 2× their 2.2 mm diameter; the 2 m rack cables are drawn short; the carrier is not to scale', s: 'a 32 ns pulse holds 159 cycles at 4.97 GHz: too fine to draw'},
];

// ------------------------------------------------------------------------------------------------ the cryostat
export const C_MM_NS = 299.792458; // speed of light, mm per ns
export const V_COAX = 0.7 * C_MM_NS; // PTFE coax, velocity factor 0.7 [typ]

// y is height in mm from the room-temperature flange (0), going down
export const STAGES = [
  {id: 'rt', name: 'Room temperature', short: '300 K', T: 300, label: '300 K', D: 640, y: 0},
  {id: 'k50', name: '50 K', short: '50 K', T: 50, label: '≈ 50 K', D: 560, y: -200},
  {id: 'k4', name: '4 K', short: '4 K', T: 4, label: '≈ 4 K', D: 500, y: -490},
  {id: 'still', name: 'Still', short: 'Still', T: 0.9, label: '≈ 0.9 K', D: 430, y: -740},
  {id: 'cp', name: 'Cold plate', short: 'CP', T: 0.1, label: '≈ 100 mK', D: 370, y: -910},
  {id: 'mxc', name: 'Mixing chamber', short: 'MXC', T: 0.01, label: '≈ 10 mK', D: 294, y: -1050},
];
export const PLATE_T = 12; // mm [asm]
export const GAP_MM = [200, 290, 250, 170, 140]; // cable length between plates [src]
export const RT_CABLE_MM = 2000; // AWG rack to the cryostat flange [asm]
export const CABLE_LOSS_DB = 9; // total through the cryostat [src]
const CABLE_LOSS_PER_MM = CABLE_LOSS_DB / GAP_MM.reduce((a, b) => a + b, 0);
export const RT_CABLE_LOSS_DB = 1; // [asm]
export const JUMPER_MM = 60; // the last stretch, mixing-chamber plate ↔ sample box [asm]

// the five tracked lines. Each lists its parts from the room-temperature instrument down to the chip (or the reverse
// for the output line): kind 'cable' runs between two plates, 'att' is an attenuator (dB loss) on a plate, 'amp'
// has gain. P0 is the peak power the instrument puts out.
const att = (at, db, name) => ({kind: 'att', at, db: -db, name: name || `${db} dB attenuator`});
export const LINES = {
  D0: {name: 'Drive q0', short: 'DRIVE', P0: -20, f: 4.97, parts: [att('k4', 20), att('cp', 20), att('mxc', 20)]},
  D1: {name: 'Drive q1', short: 'DRIVE q1', P0: -20, f: 4.872, parts: [att('k4', 20), att('cp', 20), att('mxc', 20)]},
  F: {name: 'Coupler flux (CZ)', short: 'FLUX', P0: -20, f: 0, parts: [att('k4', 10), att('cp', 10)]},
  RIN: {name: 'Readout in', short: 'READOUT IN', P0: -30, f: 7.0, parts: [att('k4', 20), att('cp', 20), att('mxc', 20)]},
  // the output line, in the direction of travel (chip → room temperature)
  ROUT: {
    name: 'Readout out', short: 'READOUT OUT', P0: -100, f: 7.0, out: true,
    parts: [
      {kind: 'amp', at: 'mxc', db: -0.5, name: 'Isolator'},
      {kind: 'amp', at: 'mxc', db: 20, name: 'TWPA (20 dB gain)'},
      {kind: 'amp', at: 'mxc', db: -0.5, name: 'Isolator'},
      {kind: 'amp', at: 'mxc', db: -1, name: 'Band-pass filter'},
      {kind: 'amp', at: 'cp', db: -0.5, name: 'Circulator'},
      {kind: 'amp', at: 'k4', db: 38, name: 'HEMT (38 dB gain)'},
      {kind: 'amp', at: 'rt', db: 35, name: 'Room-temperature amplifier'},
    ],
  },
};

/**
 * The line as a list of steps in the direction of travel: {from, to, mm (physical length), dbCable, atPlate, db, name}.
 * Drive/readout-in lines run down from room temperature; the output line runs up from the chip.
 */
export function chain(id) {
  const L = LINES[id];
  const idx = {rt: 0, k50: 1, k4: 2, still: 3, cp: 4, mxc: 5};
  const steps = [];
  let dbm = L.P0;
  let mm = 0;
  const push = (s) => {
    s.p0 = dbm;
    s.mm0 = mm;
    dbm += s.dbLoss ?? 0;
    mm += s.mm ?? 0;
    s.p1 = dbm;
    s.mm1 = mm;
    steps.push(s);
  };
  if (!L.out) {
    push({kind: 'rtcable', plate: 'rt', mm: RT_CABLE_MM, dbLoss: -RT_CABLE_LOSS_DB, name: 'Rack cable'});
    for (let i = 0; i < 5; i++) {
      const a = STAGES[i];
      const b = STAGES[i + 1];
      push({kind: 'cable', from: a.id, to: b.id, mm: GAP_MM[i], dbLoss: -GAP_MM[i] * CABLE_LOSS_PER_MM, name: `Cable ${a.short} → ${b.short}`});
      for (const p of L.parts.filter((q) => q.at === b.id)) push({kind: 'part', plate: b.id, mm: 0, dbLoss: p.db, name: p.name, part: p});
    }
    push({kind: 'cable', from: 'mxc', to: 'chip', mm: JUMPER_MM, dbLoss: 0, name: 'Jumper to the sample box'});
  } else {
    push({kind: 'cable', from: 'chip', to: 'mxc', mm: JUMPER_MM, dbLoss: 0, name: 'Jumper from the sample box'});
    // from the chip up: the parts at the mixing chamber, the cable up, the circulator at CP, the cable up, the HEMT at 4 K...
    for (const p of L.parts.filter((q) => q.at === 'mxc')) push({kind: 'part', plate: 'mxc', mm: 0, dbLoss: p.db, name: p.name, part: p});
    for (let i = 4; i >= 0; i--) {
      const a = STAGES[i + 1];
      const b = STAGES[i];
      // superconducting NbTi cable from the mixing chamber to 4 K: no loss; stainless from 4 K up: ≈ 10 dB over 4 K → RT [src: Krinner §3.4]
      const sc = i >= 2;
      const stainless = !sc;
      const loss = sc ? 0 : -GAP_MM[i] * (10 / (GAP_MM[0] + GAP_MM[1])); // 10 dB spread over 4 K→50 K and 50 K→RT by length
      push({kind: 'cable', from: a.id, to: b.id, mm: GAP_MM[i], dbLoss: loss, name: `${sc ? 'NbTi' : 'Stainless'} cable ${a.short} → ${b.short}`, stainless});
      for (const p of L.parts.filter((q) => q.at === b.id)) push({kind: 'part', plate: b.id, mm: 0, dbLoss: p.db, name: p.name, part: p});
    }
    push({kind: 'rtcable', plate: 'rt', mm: RT_CABLE_MM, dbLoss: -1, name: 'Rack cable'});
  }
  steps.total = mm;
  steps.pEnd = dbm;
  steps.delay = mm / V_COAX; // ns
  return steps;
}

// ------------------------------------------------------------------------------------------------ the qubits
export const QB = {
  f01: [4.97, 4.872], // GHz [typ, asm]
  alpha: -0.34, // GHz
  T1: 165000, // ns
  T2: 140000,
  gate1: 32, // ns, single-qubit gate (a truncated Gaussian, sigma = length / 4)
  cz: 100, // ns
  ro: 2000, // ns
  err: 0.015, // assignment error
  wr: 7.0, // GHz readout resonator [asm]
  kappa: 2 * Math.PI * 0.005, // rad/ns (κ/2π = 5 MHz) [asm]
};

// the gate sequence in CHIP time (ns): the Bell-pair circuit, H on q0 and CNOT q0→q1, in IBM's native gates
export const SEQ = {
  y90: {t0: 0, t1: 32}, // RY(π/2) on q0 (= H|0⟩) and on q1 (the first half of the CNOT's H)
  cz: {t0: 40, t1: 140},
  vz: {t: 144}, // virtual Z on q1: a software frame change, no pulse
  y90b: {t0: 148, t1: 180}, // RY(π/2) on q1: H = RY(π/2)·Z closes the CNOT
  ro: {t0: 200, t1: 2200},
};

// story time s (seconds on the page) → real time τ (ns, from the moment the AWG starts the first drive pulse).
// The one input to everything. The slope is shown on the page as the live slow-down factor.
export const WARP = [[0, -30], [4, -2], [6, 0], [14, 68], [26, 170], [30, 206], [34, 238], [43, 2300], [47, 2330]];
export const S_TOTAL = 47;

export const THEMES = {
  dark: {
    bg: '#000000', bg2: '#050403', gold: '#e5b556', copper: '#cc7e3e', ember: '#ad4f2b', steel: '#779cb3',
    text: '#f3efe6', dim: 'rgba(243,239,230,.66)', mute: 'rgba(243,239,230,.40)', line: 'rgba(243,239,230,.16)', panel: 'rgba(8,7,6,.72)',
    accent: '#ffb347', plate: '#d9a63f', plateRough: 0.34, steel3: '#8a9096', cable: '#d9a63f', cableD: '#a97a2e', pcb: '#25292e', chip: '#566b7e',
    envI: 1.0, key: 2.6, rim: 3.2, hemi: 0.18, bloom: 0.55, glass: 0.10,
  },
  light: {
    bg: '#ecebe7', bg2: '#e2e0db', gold: '#a8741c', copper: '#a85a1c', ember: '#c2461a', steel: '#3a6f8f',
    text: '#16181b', dim: 'rgba(22,24,27,.68)', mute: 'rgba(22,24,27,.44)', line: 'rgba(22,24,27,.18)', panel: 'rgba(250,249,246,.82)',
    accent: '#e0500f', plate: '#b8873a', plateRough: 0.42, steel3: '#5d646b', cable: '#8c6a2c', cableD: '#6e5222', pcb: '#98a4af', chip: '#5d7487',
    envI: 1.1, key: 2.4, rim: 1.4, hemi: 0.9, bloom: 0.18, glass: 0.16,
  },
};
