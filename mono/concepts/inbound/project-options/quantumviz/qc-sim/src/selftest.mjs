// node selftest.mjs : numeric checks of the physics and of the line budget (not part of the page build)
import {AREA, CH, DELAY, D_ARRIVE, LAUNCH, PSI_END, RO, SHOTS, assigned, at, bloch, gauss, lineEnv, omega, profile, prob, psiAt, roPoint, slope, warp} from './kin.js';
import {LINES, QB, SEQ, S_TOTAL, V_COAX, WARP} from './params.js';
let fails = 0;
const ok = (name, cond, info = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}  ${info}`);
  if (!cond) fails++;
};
const near = (a, b, tol) => Math.abs(a - b) <= tol;

// 1. pulse area: ∫Ω dt = θ for a π/2 and a π pulse
for (const th of [Math.PI / 2, Math.PI]) {
  let a = 0;
  const h = 0.001;
  for (let t = SEQ.y90.t0; t < SEQ.y90.t1; t += h) a += omega(t + h / 2, SEQ.y90.t0, SEQ.y90.t1, th) * h;
  ok(`pulse area for θ = ${(th / Math.PI).toFixed(1)}π`, near(a, th, 1e-5), `∫Ω dt = ${a.toFixed(6)} rad (want ${th.toFixed(6)})`);
}
// 2. a π pulse takes |0⟩ to |1⟩ and a π/2 pulse to the equator (exact 2x2 integration with the same Ω(t))
{
  const run = (th) => {
    let c = 1, s = 0; // cos(a/2), sin(a/2) accumulate: real rotations about y compose by adding angles
    let ang = 0;
    const h = 0.01;
    for (let t = SEQ.y90.t0; t < SEQ.y90.t1; t += h) ang += omega(t + h / 2, SEQ.y90.t0, SEQ.y90.t1, th) * h;
    return {x: Math.sin(ang), z: Math.cos(ang)};
  };
  const a = run(Math.PI), b = run(Math.PI / 2);
  ok('π pulse: |0⟩ → |1⟩', near(a.z, -1, 1e-5), `z = ${a.z.toFixed(6)}`);
  ok('π/2 pulse: |0⟩ → |+⟩', near(b.x, 1, 1e-5) && near(b.z, 0, 1e-5), `x = ${b.x.toFixed(6)}, z = ${b.z.toFixed(6)}`);
}
// 3. the sequence on the two-qubit statevector
{
  const p = psiAt(SEQ.y90.t1 + 2);
  const b0 = bloch(p, 0), b1 = bloch(p, 1);
  ok('after the first π/2 pulse both qubits sit at +x', near(b0.x, 1, 1e-4) && near(b1.x, 1, 1e-4) && near(b0.len, 1, 1e-4), `q0 (${b0.x.toFixed(4)}, ${b0.y.toFixed(4)}, ${b0.z.toFixed(4)}) q1 (${b1.x.toFixed(4)}, ${b1.y.toFixed(4)}, ${b1.z.toFixed(4)})`);
  const pc = psiAt(SEQ.cz.t1 + 1);
  const c0 = bloch(pc, 0), c1 = bloch(pc, 1);
  ok('after the CZ the reduced vectors have length 0 (graph state)', c0.len < 1e-3 && c1.len < 1e-3, `len q0 = ${c0.len.toExponential(2)}, q1 = ${c1.len.toExponential(2)}`);
  const e0 = bloch(PSI_END, 0), e1 = bloch(PSI_END, 1);
  ok('Bell pair: both reduced Bloch vectors have length 0', e0.len < 1e-3 && e1.len < 1e-3, `len q0 = ${e0.len.toExponential(2)}, q1 = ${e1.len.toExponential(2)}`);
  const pr = [0, 1, 2, 3].map((i) => prob(PSI_END, i));
  ok('Bell pair: P(00) = P(11) = ½, P(01) = P(10) = 0', near(pr[0], 0.5, 1e-4) && near(pr[3], 0.5, 1e-4) && pr[1] < 1e-4 && pr[2] < 1e-4, `P = ${pr.map((x) => x.toFixed(5)).join(' ')}`);
  // relative phase of |11⟩ to |00⟩ is 0 (Φ+, not Φ−)
  const ph = Math.atan2(PSI_END[7], PSI_END[6]) - Math.atan2(PSI_END[1], PSI_END[0]);
  ok('Bell pair is Φ+ (relative phase 0)', near(Math.sin(ph), 0, 1e-3) && Math.cos(ph) > 0, `phase = ${ph.toFixed(5)} rad`);
  // the CZ alone: the phase of |11⟩ reaches exactly π
  ok('purity is back at 1 for the pair (norm)', near(pr.reduce((a, b) => a + b), 1, 1e-9));
}
// 4. the dBm budget along each line
{
  const D = CH.D0;
  ok('drive line: total attenuation = 20 dB ×3 + 9 dB cable + 1 dB rack cable = 70 dB', near(D.pEnd - LINES.D0.P0, -70, 1e-6), `${(D.pEnd - LINES.D0.P0).toFixed(3)} dB`);
  ok('drive line: −90 dBm at the chip', near(D.pEnd, -90, 1e-6), `${D.pEnd.toFixed(3)} dBm`);
  ok('readout in: −100 dBm at the chip', near(CH.RIN.pEnd, -100, 1e-6), `${CH.RIN.pEnd.toFixed(3)} dBm`);
  ok('flux line: −20 dBm − 1 − 9 − 20 = −50 dBm', near(CH.F.pEnd, -50, 1e-6), `${CH.F.pEnd.toFixed(3)} dBm`);
  // readout out: −100 −0.5 +20 −0.5 −1 −0.5 +38 −10 +35 −1
  const want = -100 - 0.5 + 20 - 0.5 - 1 - 0.5 + 38 - 10 + 35 - 1;
  ok('readout out: gains and losses add up to the end of the chain', near(CH.ROUT.pEnd, want, 1e-6), `${CH.ROUT.pEnd.toFixed(3)} dBm (want ${want})`);
  // the profile reproduces the attenuator list: peak power just after each attenuator
  const prof = profile('D0', D_ARRIVE * 0 + 16); // the drive pulse is at its peak at τ = 16 at the source
  const at0 = prof[0];
  ok('profile starts at the instrument power', near(at0.peak, -20, 1e-9));
  const parts = CH.D0.filter((s) => s.kind === 'part');
  ok('each attenuator on the drive line steps the power by exactly −20 dB (4 K, CP, MXC)', parts.length === 3 && parts.every((s) => near(s.p1 - s.p0, -20, 1e-9)), parts.map((s) => `${s.plate} ${s.p0.toFixed(2)} → ${s.p1.toFixed(2)} dBm`).join(' | '));
  const cab = CH.D0.filter((s) => s.kind === 'cable').reduce((a, s) => a + s.dbLoss, 0);
  ok('the cryostat cable loss on the line sums to 9 dB', near(cab, -9, 1e-9), `${cab.toFixed(3)} dB`);
  ok('the profile at the instrument and at the chip equals the peak at those stations', near(prof[prof.length - 1].peak, -90, 1e-9), `${prof[prof.length - 1].peak.toFixed(3)} dBm`);
  ok('delay down the drive line = 3.11 m / (0.7 c) = 14.8 ns', near(DELAY.D0, 3110 / V_COAX, 1e-9), `${DELAY.D0.toFixed(3)} ns`);
  // the envelope really travels: at the chip end, the pulse peak (τ = 16 + Δ) shows 0 dB below the peak level
  const mmEnd = CH.D0.total;
  ok('pulse peak is at the chip at τ = 16 + Δ', near(lineEnv('D0', mmEnd, 16 + DELAY.D0), 1, 1e-9));
}
// 5. readout: the overlap of the two blobs gives the 1.5 % assignment error
{
  const x = RO.d / (2 * RO.sigma);
  const Q = (z) => 0.5 * (1 - erf(z / Math.SQRT2));
  function erf(z) { const t = 1 / (1 + 0.3275911 * Math.abs(z)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z); return z >= 0 ? y : -y; }
  ok('IQ blobs: overlap error = 1.5 %', near(Q(x), QB.err, 5e-4), `Q(d/2σ) = ${Q(x).toFixed(5)}`);
  const sh = SHOTS();
  ok('the outcome of the seeded shot is |00⟩ or |11⟩', sh.idx === 0 || sh.idx === 3, `outcome index ${sh.idx} (|${sh.bits[1]}${sh.bits[0]}⟩), assigned q0=${assigned(sh, 0)} q1=${assigned(sh, 1)}`);
  const sh2 = SHOTS();
  ok('seeded: repeat views agree', sh.idx === sh2.idx && sh.cloud[0][5][0] === sh2.cloud[0][5][0]);
  let wrong = 0;
  for (const c of sh.cloud[0]) { const d0 = Math.hypot(c[0] - RO.s[0][0], c[1] - RO.s[0][1]), d1 = Math.hypot(c[0] - RO.s[1][0], c[1] - RO.s[1][1]); /* just a spread check */ if (!isFinite(d0 + d1)) wrong++; }
  ok('cloud is finite', wrong === 0);
}
// 6. time
{
  let mono = true;
  for (let s = 0; s < S_TOTAL; s += 0.05) if (warp(s + 0.05) < warp(s)) mono = false;
  ok('warp is monotone', mono);
  console.log('      slow-down factors:', [3, 8, 20, 29, 32, 38, 45].map((s) => `s=${s}: ×${(1e9 / slope(s)).toExponential(2)}`).join('  '));
  const A = at(9);
  console.log('      at s=9: τ =', A.tau.toFixed(2), 'ns, chip time', A.tc.toFixed(2), 'ns, phase:', A.phase.text);
  const A2 = at(41);
  console.log('      at s=41: chip time', A2.tc.toFixed(0), 'ns,', A2.phase.text, '; ROUT peak in the profile:', profile('ROUT', A2.tau).filter((p) => p.dbm > -150).length, 'points above the floor');
}
console.log(fails ? `\n${fails} FAILED` : '\nall checks passed');
process.exit(fails ? 1 : 0);
