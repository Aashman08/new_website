// numeric self-test: node src/selftest.mjs
import {ALT, SENSOR, SPEED} from './params.js';
import {DT_TRIG, DX, FOOT, GSD, LINES, LINE_SP, PHASES, S_TOTAL, T_REAL, TRIG, at, ndvi} from './kin.js';
const ok = (name, got, want, tol) => { const pass = Math.abs(got - want) <= tol; console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}: ${got.toFixed(4)} (want ${want} ± ${tol})`); if (!pass) process.exitCode = 1; };
ok('footprint across track at 30 m (m)', FOOT.W, 2 * 30 * Math.tan(31.1 * Math.PI / 180), 1e-9);
ok('footprint along track at 30 m (m)', FOOT.L, 27.22, 0.01);
ok('GSD (cm/px)', GSD * 100, 1.105, 0.001);
ok('photo spacing for 75% forward overlap (m)', DX, 0.25 * FOOT.L, 1e-9);
ok('trigger interval at 5 m/s (s)', DT_TRIG, 0.25 * FOOT.L / 5, 1e-9);
ok('line spacing for 65% side overlap (m)', LINE_SP, 0.35 * FOOT.W, 1e-9);
ok('NDVI healthy (50% NIR, 8% red)', ndvi(0.5, 0.08), 0.724, 0.001);
ok('NDVI stressed (40% NIR, 30% red)', ndvi(0.4, 0.3), 0.143, 0.001);
// the flight: starts and ends on the ground at home with the props still, reaches 30 m, the lean at cruise ~10°
const a0 = at(0), a1 = at(S_TOTAL - 1e-6), mid = at(PHASES.find((p) => p.name === 'survey line 2').s0 + 3);
ok('start altitude (m)', a0.alt, 0, 1e-9);
ok('end altitude (m)', a1.alt, 0, 1e-6);
ok('start prop speed', a0.spin, 0, 1e-9);
ok('survey altitude mid-line (m)', mid.alt, ALT, 1e-6);
ok('cruise speed mid-line (m/s)', mid.speed, SPEED, 0.01);
ok('lean at cruise (deg)', mid.lean * 180 / Math.PI, 9.97, 0.1);
ok('yaw: end ≡ start (mod 2π)', Math.abs(Math.sin((a1.yaw - a0.yaw) / 2)), 0, 1e-6);
ok('prop angle: end ≡ start (mod π)', Math.abs(Math.sin(a1.propAngle - a0.propAngle)), 0, 1e-3);
// consecutive photos on a line are DX apart
const t = TRIG.filter((q) => q.line === 1);
ok('spacing between photos on line 2 (m)', Math.hypot(t[1].x - t[0].x, t[1].z - t[0].z), DX, 1e-3);
console.log(`lines at z = ${LINES.map((z) => z.toFixed(2)).join(', ')} m · ${TRIG.length} photos · flight ${T_REAL.toFixed(1)} s real = ${S_TOTAL.toFixed(2)} s story`);
console.log(PHASES.map((p) => `${p.name} ${p.s0.toFixed(2)}–${p.s1.toFixed(2)}`).join(' | '));
void SENSOR;
