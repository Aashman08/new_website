// Drone NDVI teardown · the geometry, built from code against the user's photo: a DJI Phantom 2 (white shell, red stripes on
// the front arms, silver motors, two-blade props, U-shaped landing gear) carrying the team's payload under its belly: a black
// power bank, a white 3D-printed case with two Raspberry Pis and their jumper wires, and the two cameras looking straight down.
// update(S, vis) poses everything from the frame's state (kin.at); nothing is keyframed.
import * as THREE from 'three';
import {DX, FOOT, LINES, PATH, TRIG, at} from './kin.js';
import {ALT, ARM_R, BANK, BODY_H, BODY_W, BOX, C, CAM, FIELD, GEAR_H, GEAR_SPAN, HOME, PI, PROP_D, SENSOR} from './params.js';

const V3 = THREE.Vector3;
const D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function buildMachine(textures) {
  const root = new THREE.Group();
  const anchors = {};
  const std = (o) => new THREE.MeshStandardMaterial({envMapIntensity: 0.55, ...o});
  const mats = {
    shell: std({color: C.shell, roughness: 0.42, metalness: 0}),
    shellIn: std({color: '#cfd2d4', roughness: 0.6}),
    metal: std({color: C.metal, roughness: 0.32, metalness: 0.9}),
    dark: std({color: '#1c1d1f', roughness: 0.5, metalness: 0.2}),
    prop: std({color: '#e9e9e6', roughness: 0.5, transparent: true}),
    red: std({color: C.red, roughness: 0.4}),
    pcb: std({color: C.pcb, roughness: 0.55, metalness: 0.05}),
    chipBlack: std({color: '#151515', roughness: 0.4}),
    silver: std({color: '#b9bcbf', roughness: 0.28, metalness: 0.95}),
    print: std({color: C.print, roughness: 0.7, transparent: true}),
    bank: std({color: C.black, roughness: 0.45, metalness: 0.1}),
    battery: std({color: '#5d6064', roughness: 0.5}),
    lens: std({color: '#0a0a0a', roughness: 0.15, metalness: 0.4}),
    ribbon: std({color: '#dfe3e6', roughness: 0.6}),
  };
  const ledF = new THREE.MeshBasicMaterial({color: '#ff4a2a'});
  const ledB = new THREE.MeshBasicMaterial({color: '#4dd36b'});
  const mesh = (g, m, parent, cast = true) => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = cast;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  };

  // ---------------------------------------------------------------------------------------------- the field (their real images)
  const field = new THREE.Group();
  root.add(field);
  // The field in 3D. ILLUSTRATIVE: the vegetation's height is worked out from the team's own NDVI map (dense, healthy
  // vegetation stands taller; bare or stressed ground lower), up to HMAX, a tallgrass-prairie height; it is not measured
  // (the team's measured 3D structure was their Agisoft photogrammetry model). The take-off spot is kept flat, as a mown patch.
  const HMAX = 0.9, GW = 321, GH = 201;
  const Hgt = new Float32Array(GW * GH);
  {
    const cv = document.createElement('canvas');
    cv.width = GW;
    cv.height = GH;
    const cx = cv.getContext('2d', {willReadFrequently: true});
    let px = null;
    try {
      cx.drawImage(textures.ndvi.image, 0, 0, GW, GH);
      px = cx.getImageData(0, 0, GW, GH).data;
    } catch (e) { px = null; }
    const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
    const raw = new Float32Array(GW * GH);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const k = j * GW + i;
      // the map runs red (low NDVI) through white to green (high): green minus red is the vegetation measure
      const v = px ? clamp((px[k * 4 + 1] - px[k * 4] + 255) / 510, 0, 1) : 0.5;
      raw[k] = v * v * (3 - 2 * v) * (0.9 + 0.2 * hash(i, j));
    }
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {   // a light blur: the canopy is continuous
      let a = 0, n = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = clamp(i + di, 0, GW - 1), jj = clamp(j + dj, 0, GH - 1);
        a += raw[jj * GW + ii]; n++;
      }
      const x = -FIELD.w / 2 + (i / (GW - 1)) * FIELD.w, z = -FIELD.h / 2 + (j / (GH - 1)) * FIELD.h;
      const dh = Math.hypot(x - HOME.x, z - HOME.z);
      const pad = clamp((dh - 1.2) / 1.0, 0, 1);
      Hgt[j * GW + i] = HMAX * (a / n) * pad * pad * (3 - 2 * pad);
    }
  }
  const heightAt = (x, z) => {
    const fi = clamp(((x + FIELD.w / 2) / FIELD.w) * (GW - 1), 0, GW - 1), fj = clamp(((z + FIELD.h / 2) / FIELD.h) * (GH - 1), 0, GH - 1);
    const i = Math.min(GW - 2, Math.floor(fi)), j = Math.min(GH - 2, Math.floor(fj)), a = fi - i, b = fj - j;
    const h = (ii, jj) => Hgt[jj * GW + ii];
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
  };
  const CANOPY = HMAX + 0.08;   // footprints and photo flashes are drawn on top of the canopy
  const groundGeo = new THREE.PlaneGeometry(FIELD.w, FIELD.h, GW - 1, GH - 1);
  {
    const pa = groundGeo.attributes.position;
    for (let k = 0; k < pa.count; k++) pa.setZ(k, Hgt[k]);   // (rows run from the far edge, as the grid does: local z becomes height once the plane is laid flat)
    groundGeo.computeVertexNormals();
    // the relief shaded once, toward the key light, into the vertex colours (the photos keep their own colours on flat ground)
    const na = groundGeo.attributes.normal, col = new Float32Array(pa.count * 3);
    const Lx = -0.45, Ly = 0.69, Lz = 0.6;
    for (let k = 0; k < pa.count; k++) {
      const nx = na.getX(k), ny = na.getZ(k), nz = -na.getY(k);   // the normal, laid flat with the plane
      const sh = clamp(0.36 + 0.92 * Math.max(0, nx * Lx + ny * Ly + nz * Lz), 0.45, 1.25);
      col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = sh;
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshBasicMaterial({map: textures.rgb, color: '#d9d9d9', vertexColors: true, toneMapped: false}));
  ground.rotation.x = -Math.PI / 2;
  field.add(ground);
  // the NDVI map, revealed under every photo taken (an alpha mask painted from the photos' footprints)
  const MW = 640;
  const MH = Math.round((MW * FIELD.h) / FIELD.w);
  const maskCv = document.createElement('canvas');
  maskCv.width = MW;
  maskCv.height = MH;
  const mctx = maskCv.getContext('2d');
  const maskTex = new THREE.CanvasTexture(maskCv);
  const ndviMat = new THREE.MeshBasicMaterial({map: textures.ndvi, alphaMap: maskTex, vertexColors: true, transparent: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4});
  const ndviPlane = new THREE.Mesh(groundGeo, ndviMat);   // (the same 3D surface: the map is revealed on the vegetation itself)
  ndviPlane.rotation.x = -Math.PI / 2;
  field.add(ndviPlane);
  // the field's edge
  const edgePts = [];
  for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) for (let t = 0; t < 1; t += 1 / 60) {
    const x = ((ax + (bx - ax) * t) * FIELD.w) / 2, z = ((az + (bz - az) * t) * FIELD.h) / 2;
    edgePts.push(new V3(x, heightAt(x, z) + 0.05, z));
  }
  const edge = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(edgePts), new THREE.LineBasicMaterial({color: C.chart, transparent: true, opacity: 0.35}));
  field.add(edge);
  // the home point
  const homeRing = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.75, 48), new THREE.MeshBasicMaterial({color: C.flower, transparent: true, opacity: 0.8, toneMapped: false}));
  homeRing.rotation.x = -Math.PI / 2;
  homeRing.position.set(HOME.x, heightAt(HOME.x, HOME.z) + 0.05, HOME.z);
  field.add(homeRing);
  anchors.home = new V3(HOME.x + 0.75, 0.05, HOME.z);
  anchors.field = new V3(-FIELD.w / 2, heightAt(-FIELD.w / 2, FIELD.h / 2) + 0.05, FIELD.h / 2);

  // the planned path (dim) and the path flown so far (bright), on the ground
  const pathPts = PATH.map((p) => new V3(p.x, heightAt(p.x, p.z) + 0.12, p.z));   // (draped over the vegetation)
  const planned = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pathPts), new THREE.LineDashedMaterial({color: C.sky, dashSize: 1.2, gapSize: 0.9, transparent: true, opacity: 0.35}));
  planned.computeLineDistances();
  field.add(planned);
  const flown = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pathPts.map((p) => p.clone().setY(p.y + 0.02))), new THREE.LineBasicMaterial({color: C.chart, transparent: true, opacity: 0.95}));
  field.add(flown);
  anchors.line = new V3(0, heightAt(0, LINES[1] ?? 0) + 0.14, LINES[1] ?? 0);
  // the photo points
  const trigGeo = new THREE.BufferGeometry().setFromPoints(TRIG.map((q) => new V3(q.x, heightAt(q.x, q.z) + 0.18, q.z)));
  const trigPts = new THREE.Points(trigGeo, new THREE.PointsMaterial({color: C.flower, size: 6, sizeAttenuation: false, transparent: true, opacity: 0.95}));
  field.add(trigPts);

  // Grass blades round the take-off spot, where the camera comes close: each takes the colour of the photo at its root and
  // turns to the NDVI map's colour when that ground has been photographed (the same reveal mask), and sways a little.
  // Illustrative: the blades stand for the vegetation the photos show; they are not counted or measured.
  const NB = 40000;   // densest round the take-off spot (about 200 a square metre within a few metres), thinning outward
  const bladeGeo = new THREE.PlaneGeometry(0.026, 1, 1, 4);
  bladeGeo.translate(0, 0.5, 0);
  const phase = new Float32Array(NB);
  const grass = new THREE.InstancedMesh(bladeGeo, new THREE.ShaderMaterial({
    uniforms: {uRgb: {value: textures.rgb}, uNdvi: {value: textures.ndvi}, uMask: {value: maskTex}, uT: {value: 0}, uField: {value: new THREE.Vector2(FIELD.w, FIELD.h)}},
    vertexShader: `
      attribute float aPhase;
      uniform float uT;
      uniform vec2 uField;
      varying vec2 vUv;
      varying float vH;
      varying float vVar;
      void main() {
        vVar = fract(aPhase * 0.159);
        vec3 p = position;
        p.x *= 1.0 - 0.85 * p.y;   // a blade tapers to its tip
        mat4 im = mat4(1.0);
        #ifdef USE_INSTANCING
          im = instanceMatrix;
        #endif
        vec4 base = modelMatrix * im * vec4(0.0, 0.0, 0.0, 1.0);
        vec4 wp = modelMatrix * im * vec4(p, 1.0);
        float bend = position.y * position.y;
        wp.xz += vec2(sin(uT * 1.6 + aPhase), cos(uT * 1.3 + aPhase * 1.7)) * 0.06 * bend;
        vUv = vec2((base.x + uField.x * 0.5) / uField.x, 1.0 - (base.z + uField.y * 0.5) / uField.y);
        vH = position.y;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform sampler2D uRgb, uNdvi, uMask;
      varying vec2 vUv;
      varying float vH;
      varying float vVar;
      void main() {
        vec3 rgb = texture2D(uRgb, vUv).rgb * 0.85;
        vec3 nd = texture2D(uNdvi, vUv).rgb;
        float m = texture2D(uMask, vUv).g;
        vec3 c = mix(rgb, nd, m) * (0.5 + 0.55 * vH) * (0.82 + 0.36 * vVar);   // darker at the root, a little variety blade to blade
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
    toneMapped: false,
  }), NB);
  {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), s4 = new V3(), t4 = new V3();
    let n = 0;
    while (n < NB) {
      const r = 1.3 + Math.pow(rnd(), 1.8) * 12.7, a = rnd() * Math.PI * 2;
      const x = HOME.x + Math.cos(a) * r, z = HOME.z + Math.sin(a) * r;
      if (Math.abs(x) > FIELD.w / 2 - 0.2 || Math.abs(z) > FIELD.h / 2 - 0.2) continue;
      e4.set((rnd() - 0.5) * 0.35, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.35);
      q4.setFromEuler(e4);
      const hb = 0.12 + 0.3 * rnd();
      s4.set(1, hb, 1);
      t4.set(x, heightAt(x, z) - 0.06, z);
      m4.compose(t4, q4, s4);
      grass.setMatrixAt(n, m4);
      phase[n] = rnd() * 6.283;
      n++;
    }
    bladeGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
    grass.instanceMatrix.needsUpdate = true;
    grass.computeBoundingSphere();
  }
  field.add(grass);
  anchors.trig = new V3();

  // ---------------------------------------------------------------------------------------------- the drone
  const drone = new THREE.Group();
  root.add(drone);
  const airframe = new THREE.Group();
  drone.add(airframe);
  // the shell's body: a smooth flattened pebble, and four arms out to the motors at ±45° and ±135° (nose = +x)
  const body = mesh(new THREE.SphereGeometry(1, 48, 24), mats.shell, airframe);
  body.scale.set(BODY_W / 2, BODY_H / 2, BODY_W / 2.3);
  const bodyBelly = mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.03, 40), mats.shell, airframe);
  bodyBelly.position.y = -0.026;
  const ARMS = [45, -45, 135, -135];
  const motors = [];
  const props = [];
  ARMS.forEach((deg, i) => {
    const a = deg * D2R;
    const dir = new V3(Math.cos(a), 0, -Math.sin(a));
    const len = ARM_R - 0.03;
    const arm = mesh(new THREE.CylinderGeometry(0.016, 0.026, len, 24), mats.shell, airframe);
    arm.position.copy(dir.clone().multiplyScalar(0.03 + len / 2)).setY(0.004);
    arm.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir.clone().negate());
    const tip = dir.clone().multiplyScalar(ARM_R);
    const pod = mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.034, 32), mats.shell, airframe);
    pod.position.copy(tip).setY(0.002);
    const motor = mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.021, 32), mats.metal, airframe);
    motor.position.copy(tip).setY(0.029);
    const bell = mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.012, 16), mats.silver, airframe);
    bell.position.copy(tip).setY(0.044);
    motors.push(motor);
    // the red stripes on the two front arms (the front of a Phantom)
    if (deg === 45 || deg === -45)
      for (const k of [0.62, 0.78]) {
        const band = mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.011, 28), mats.red, airframe, false);
        const r = ARM_R * k;
        band.position.copy(dir.clone().multiplyScalar(r)).setY(0.004);
        band.quaternion.copy(arm.quaternion);
        band.scale.set(1 - (k - 0.6) * 0.5, 1, 1 - (k - 0.6) * 0.5);
      }
    // an LED under each arm: red at the front, green at the back
    const led = mesh(new THREE.SphereGeometry(0.0055, 12, 8), deg === 45 || deg === -45 ? ledF : ledB, airframe, false);
    led.position.copy(tip).setY(-0.017);
    // the propeller: two blades and the blur of the spinning disc
    const prop = new THREE.Group();
    prop.position.copy(tip).setY(0.052);
    airframe.add(prop);
    const blades = new THREE.Group();
    prop.add(blades);
    for (const sgn of [1, -1]) {
      const blade = mesh(new THREE.BoxGeometry(PROP_D / 2 - 0.008, 0.0025, 0.019), mats.prop, blades);
      blade.position.x = sgn * (PROP_D / 4 + 0.002);
      blade.rotation.x = sgn * 0.18;
      const tipB = mesh(new THREE.BoxGeometry(0.03, 0.0022, 0.013), mats.prop, blades);
      tipB.position.x = sgn * (PROP_D / 2 - 0.016);
      tipB.rotation.x = sgn * 0.1;
    }
    mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 16), mats.silver, blades);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(PROP_D / 2, 48), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide}));
    disc.rotation.x = -Math.PI / 2;
    prop.add(disc);
    props.push({prop, blades, disc, dirSign: i % 3 === 0 ? 1 : -1});
  });
  // the flight battery inside the shell (shown when the shell is glass)
  const battery = mesh(new THREE.BoxGeometry(0.115, 0.036, 0.052), mats.battery, airframe, false);
  battery.position.set(-0.02, 0.006, 0);
  // the landing gear: two U-shaped skids
  for (const sz of [1, -1]) {
    const z = (sz * GEAR_SPAN) / 2;
    for (const sx of [1, -1]) {
      const top = new V3(sx * 0.05, -0.03, (sz * GEAR_SPAN) / 2.9);
      const bot = new V3(sx * 0.062, -0.03 - GEAR_H, z);
      const leg = mesh(new THREE.CylinderGeometry(0.0055, 0.0055, top.distanceTo(bot), 12), mats.shell, airframe);
      leg.position.copy(top).add(bot).multiplyScalar(0.5);
      leg.quaternion.setFromUnitVectors(new V3(0, 1, 0), top.clone().sub(bot).normalize());
    }
    const skid = mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.2, 12), mats.shell, airframe);
    skid.rotation.z = Math.PI / 2;
    skid.position.set(0, -0.03 - GEAR_H, z);
  }
  anchors.motor = new V3();
  anchors.prop = new V3();
  anchors.stripes = new V3();
  anchors.gear = new V3();
  anchors.battery = new V3();
  anchors.drone = new V3();
  const L = {motor: new V3(Math.cos(45 * D2R) * ARM_R, 0.03, -Math.sin(45 * D2R) * ARM_R), prop: new V3(Math.cos(-45 * D2R) * ARM_R + 0.09, 0.052, -Math.sin(-45 * D2R) * ARM_R),
    stripes: new V3(Math.cos(-45 * D2R) * ARM_R * 0.7, 0.026, -Math.sin(-45 * D2R) * ARM_R * 0.7), gear: new V3(0.065, -0.03 - GEAR_H, GEAR_SPAN / 2), battery: new V3(-0.04, 0.02, 0), drone: new V3(0, 0.0, 0)};

  // ---------------------------------------------------------------------------------------------- the payload
  const payload = new THREE.Group();
  drone.add(payload);
  const yTop = -0.04;
  // the power bank, strapped under the belly
  const bank = mesh(new THREE.BoxGeometry(BANK.w, BANK.t, BANK.d), mats.bank, payload);
  bank.position.set(0, yTop - BANK.t / 2, 0);
  // the printed case under it
  const caseTop = yTop - BANK.t - 0.004;
  const cy = caseTop - BOX.h / 2;
  const wallT = 0.0025;
  const panels = {};
  const panel = (name, w, h, d, x, y, z) => {
    panels[name] = mesh(new THREE.BoxGeometry(w, h, d), mats.print, payload);
    panels[name].position.set(x, y, z);
  };
  panel('lid', BOX.w, wallT, BOX.d, 0, caseTop - wallT / 2, 0);
  panel('mid', BOX.w - 2 * wallT, wallT, BOX.d - 2 * wallT, 0, cy + 0.004, 0);
  panel('floor', BOX.w, wallT, BOX.d, 0, caseTop - BOX.h + wallT / 2, 0);
  panel('back', wallT, BOX.h, BOX.d, -BOX.w / 2 + wallT / 2, cy, 0);
  panel('front', wallT, BOX.h, BOX.d, BOX.w / 2 - wallT / 2, cy, 0);
  panel('left', BOX.w, BOX.h, wallT, 0, cy, BOX.d / 2 - wallT / 2);
  panel('right', BOX.w, BOX.h, wallT, 0, cy, -BOX.d / 2 + wallT / 2);
  // two Raspberry Pis: the upper above the shelf, the lower under it
  const pi = (y) => {
    const g = new THREE.Group();
    g.position.set(0, y, 0);
    payload.add(g);
    mesh(new THREE.BoxGeometry(PI.w, PI.t, PI.d), mats.pcb, g);
    const soc = mesh(new THREE.BoxGeometry(0.014, 0.0012, 0.014), mats.chipBlack, g);
    soc.position.set(-0.008, 0.0014, 0.004);
    const usb = mesh(new THREE.BoxGeometry(0.017, 0.015, 0.013), mats.silver, g);
    usb.position.set(PI.w / 2 - 0.009, 0.0085, -0.012);
    const usb2 = usb.clone();
    usb2.position.z = 0.008;
    g.add(usb2);
    const eth = mesh(new THREE.BoxGeometry(0.021, 0.0135, 0.016), mats.silver, g);
    eth.position.set(PI.w / 2 - 0.011, 0.0075, 0.019);
    const hdr = mesh(new THREE.BoxGeometry(0.051, 0.0085, 0.005), mats.chipBlack, g);
    hdr.position.set(-0.004, 0.005, -PI.d / 2 + 0.0035);
    return g;
  };
  const piA = pi(cy + 0.012);
  const piB = pi(cy - 0.016);
  // the two cameras, side by side on the floor, lenses down through it
  const camera = (z, name) => {
    const g = new THREE.Group();
    g.position.set(0.018, caseTop - BOX.h - 0.0005, z);
    payload.add(g);
    mesh(new THREE.BoxGeometry(CAM.w, 0.001, CAM.d), mats.pcb, g);
    const lens = mesh(new THREE.BoxGeometry(CAM.lens, 0.005, CAM.lens), mats.lens, g);
    lens.position.y = -0.003;
    const glass = mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.0012, 16), new THREE.MeshStandardMaterial({color: name === 'nir' ? '#5068ff' : '#1d1d24', roughness: 0.05, metalness: 0.2, emissive: name === 'nir' ? '#1b2aa8' : '#000000', emissiveIntensity: 0.6}), g, false);
    glass.position.y = -0.0058;
    return g;
  };
  const camRGB = camera(-0.016, 'rgb');
  const camNIR = camera(0.016, 'nir');
  // camera ribbons up to the Pis, and the jumper wires on the upper Pi's header (as in the photo)
  for (const [cam, piG] of [[camRGB, piB], [camNIR, piA]]) {
    const a = cam.position.clone().add(new V3(-0.012, 0.004, 0));
    const b = piG.position.clone().add(new V3(0.01, 0.003, cam.position.z * 0.6));
    const curve = new THREE.CatmullRomCurve3([a, a.clone().add(new V3(-0.012, 0.012, 0)), b.clone().add(new V3(0.012, -0.006, 0)), b]);
    mesh(new THREE.TubeGeometry(curve, 24, 0.0016, 4, false), mats.ribbon, payload, false);
  }
  const WIRE = ['#d8382b', '#e8c13a', '#2f6fd6', '#3cae55', '#ef7f2a', '#8c55c9'];
  WIRE.forEach((col, i) => {
    const start = piA.position.clone().add(new V3(-0.025 + i * 0.008, 0.009, -PI.d / 2 + 0.004));
    const end = new V3(BOX.w / 2 + 0.004, cy - 0.01 + i * 0.003, -BOX.d / 2 + 0.012 + i * 0.006);
    const curve = new THREE.CatmullRomCurve3([start, start.clone().add(new V3(0.006, 0.016, -0.01)), new V3(BOX.w / 2 + 0.012, cy + 0.014, -BOX.d / 2 + 0.01 + i * 0.004), end]);
    mesh(new THREE.TubeGeometry(curve, 28, 0.0011, 6, false), std({color: col, roughness: 0.5}), payload, false);
  });
  const PL = {payload: new V3(0, cy, 0), pi1: piA.position.clone().add(new V3(-0.02, 0.003, 0.012)), pi2: piB.position.clone().add(new V3(-0.025, 0.002, 0.01)), camRGB: camRGB.position.clone().add(new V3(0, -0.006, 0)),
    camNIR: camNIR.position.clone().add(new V3(0, -0.006, 0)), bank: bank.position.clone().add(new V3(-0.03, 0.006, 0)), tray: new V3(-BOX.w / 2, cy - 0.02, BOX.d / 2), wires: new V3(BOX.w / 2 + 0.012, cy + 0.012, -BOX.d / 2 + 0.018)};
  for (const k of Object.keys(PL)) anchors[k] = new V3();
  for (const k of Object.keys(L)) anchors[k] = anchors[k] || new V3();

  // ---------------------------------------------------------------------------------------------- what the cameras see
  // the two cameras are fixed to the frame (no gimbal), so their footprints lean with the drone: each corner ray is
  // projected from the lens to the ground, which makes a trapezoid when the drone leans
  const tx = Math.tan((SENSOR.fovY / 2) * D2R);   // along the nose
  const tz = Math.tan((SENSOR.fovX / 2) * D2R);   // across
  const CORN = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => new V3(a * tx, -1, b * tz));
  const fpGeo = (n) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    return g;
  };
  const fpRGB = new THREE.LineLoop(fpGeo(4), new THREE.LineBasicMaterial({color: C.sky, transparent: true, opacity: 0.9}));
  const fpNIRfill = new THREE.Mesh(fpGeo(6), new THREE.MeshBasicMaterial({color: C.red, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, toneMapped: false}));
  const fpNIR = new THREE.LineLoop(fpGeo(4), new THREE.LineBasicMaterial({color: '#e2564f', transparent: true, opacity: 0.9}));
  const frusta = new THREE.LineSegments(fpGeo(16), new THREE.LineBasicMaterial({color: C.sky, transparent: true, opacity: 0.35}));
  const flash = new THREE.Mesh(fpGeo(6), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false}));
  for (const o of [fpRGB, fpNIRfill, fpNIR, frusta, flash]) {
    o.frustumCulled = false;
    root.add(o);
  }
  anchors.fpc = new V3();
  anchors.gsd = new V3();
  anchors.ndviEq = new V3();
  anchors.ndvi = new V3();
  // the drone, seen from far away: a ring that keeps its size on screen, and a line down to the ground (its altitude)
  const ringTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.strokeStyle = '#ffffff';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(32, 32, 24, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(32, 32, 7, 0, Math.PI * 2);
    g.fill();
    return new THREE.CanvasTexture(c);
  })();
  const marker = new THREE.Sprite(new THREE.SpriteMaterial({map: ringTex, color: C.chart, transparent: true, depthTest: false, sizeAttenuation: false, toneMapped: false}));
  marker.scale.set(0.03, 0.03, 1);
  marker.renderOrder = 5;
  root.add(marker);
  const altLine = new THREE.Line(fpGeo(2), new THREE.LineDashedMaterial({color: C.chart, dashSize: 0.8, gapSize: 0.6, transparent: true, opacity: 0.6}));
  altLine.frustumCulled = false;
  root.add(altLine);

  // every photo's footprint (the drone's pose at the moment it fired), for painting the NDVI map
  const q = new THREE.Quaternion();
  const qy = new THREE.Quaternion();
  const ql = new THREE.Quaternion();
  const poseQ = (S, out) => {
    qy.setFromAxisAngle(new V3(0, 1, 0), S.yaw);
    const dx = Math.cos(S.leanDir);
    const dz = Math.sin(S.leanDir);
    ql.setFromAxisAngle(new V3(dz, 0, -dx).normalize(), S.lean || 0);
    return out.copy(ql).multiply(qy);
  };
  const lensOff = (camRGB.position.clone().add(camNIR.position).multiplyScalar(0.5)).add(new V3(0, -0.006, 0));
  const ray = new V3();
  const project = (origin, quat, out) => {
    for (let i = 0; i < 4; i++) {
      ray.copy(CORN[i]).applyQuaternion(quat);
      const k = ray.y < -1e-3 ? -origin.y / ray.y : 1e3;
      out[i].set(origin.x + ray.x * k, 0, origin.z + ray.z * k);
    }
    return out;
  };
  const TRIG_POLY = TRIG.map((t) => {
    const S = at(t.s);
    const qq = poseQ(S, new THREE.Quaternion());
    const o = new V3(S.pos.x, S.pos.y, S.pos.z).add(lensOff.clone().applyQuaternion(qq));
    return project(o, qq, [new V3(), new V3(), new V3(), new V3()]).map((p) => [((p.x + FIELD.w / 2) / FIELD.w) * MW, ((p.z + FIELD.h / 2) / FIELD.h) * MH]);
  });
  let painted = -1;
  const paintMask = (n) => {
    if (n === painted) return;
    painted = n;
    mctx.fillStyle = '#000';
    mctx.fillRect(0, 0, MW, MH);
    mctx.fillStyle = '#fff';
    for (let i = 0; i < n; i++) {
      const p = TRIG_POLY[i];
      mctx.beginPath();
      mctx.moveTo(p[0][0], p[0][1]);
      for (let k = 1; k < 4; k++) mctx.lineTo(p[k][0], p[k][1]);
      mctx.closePath();
      mctx.fill();
    }
    maskTex.needsUpdate = true;
  };

  // ---------------------------------------------------------------------------------------------- per frame
  const tmp = new V3();
  const corners = [new V3(), new V3(), new V3(), new V3()];
  const cornersN = [new V3(), new V3(), new V3(), new V3()];
  const setLoop = (obj, pts, y) => {
    const a = obj.geometry.attributes.position;
    pts.forEach((p, i) => a.setXYZ(i, p.x, y, p.z));
    a.needsUpdate = true;
  };
  const setQuad = (obj, pts, y) => {
    const a = obj.geometry.attributes.position;
    const idx = [0, 1, 2, 0, 2, 3];
    idx.forEach((k, i) => a.setXYZ(i, pts[k].x, y, pts[k].z));
    a.needsUpdate = true;
  };
  const shellMats = [mats.shell];
  const update = (S, vis) => {
    // the drone's pose
    drone.position.set(S.pos.x, S.pos.y + 0.03 + GEAR_H, S.pos.z);   // (the skids stand on the ground at altitude 0)
    poseQ(S, drone.quaternion);
    drone.updateMatrixWorld(true);
    // propellers: two turn one way, two the other; the blades fade into a disc as they spin up
    for (const p of props) {
      p.blades.rotation.y = p.dirSign * S.propAngle;
      p.disc.material.opacity = 0.1 * S.spin;
      mats.prop.opacity = 1 - 0.45 * S.spin;
    }
    // the shell and the case: solid, glass or cut away
    const glass = vis.shell === 'glass';
    const cut = vis.shell === 'cutaway';
    for (const m of shellMats) {
      m.transparent = glass;
      m.opacity = glass ? 0.22 : 1;
      m.depthWrite = !glass;
    }
    mats.print.opacity = glass ? 0.22 : 1;
    mats.print.depthWrite = !glass;
    panels.front.visible = !cut;   // (the two walls that face the camera's usual side: +x and +z)
    panels.left.visible = !cut;
    panels.lid.visible = !cut || true;
    panels.lid.visible = true;
    battery.visible = glass || cut;
    // what the cameras see
    const lens = tmp.copy(lensOff).applyQuaternion(drone.quaternion).add(drone.position);
    project(lens, drone.quaternion, corners);
    const camN = camNIR.position.clone().add(new V3(0, -0.006, 0)).applyQuaternion(drone.quaternion).add(drone.position);
    project(camN, drone.quaternion, cornersN);
    const show = S.airborne && S.pos.y > 2 ? clamp((S.pos.y - 2) / 6, 0, 1) : 0;
    const op = show * (0.35 + 0.65 * (vis.optics || 0));
    setLoop(fpRGB, corners, CANOPY);
    setLoop(fpNIR, cornersN, 0.1);
    setQuad(fpNIRfill, cornersN, CANOPY - 0.03);
    fpRGB.material.opacity = 0.9 * op;
    fpNIR.material.opacity = 0.9 * op;
    fpNIRfill.material.opacity = 0.16 * op;
    const fa = frusta.geometry.attributes.position;
    for (let i = 0; i < 4; i++) {
      fa.setXYZ(i * 2, lens.x, lens.y, lens.z);
      fa.setXYZ(i * 2 + 1, corners[i].x, CANOPY, corners[i].z);
      fa.setXYZ(8 + i * 2, corners[i].x, CANOPY, corners[i].z);
      fa.setXYZ(8 + i * 2 + 1, corners[(i + 1) % 4].x, CANOPY, corners[(i + 1) % 4].z);
    }
    fa.needsUpdate = true;
    frusta.material.opacity = 0.4 * show * (vis.optics || 0);
    // a white flash on the ground where a photo was just taken
    const fl = clamp(1 - S.lastTrigAge / 0.9, 0, 1) * show;
    setQuad(flash, corners, CANOPY + 0.02);
    flash.material.opacity = 0.22 * fl;
    // the NDVI map, revealed under every photo taken so far; the path flown; the photo points
    paintMask(S.nTrig);
    grass.material.uniforms.uT.value = S.s;
    let k = 0;
    while (k < PATH.length - 1 && PATH[k + 1].u <= S.u) k++;
    flown.geometry.setDrawRange(0, k + 1);
    trigGeo.setDrawRange(0, S.nTrig);
    // the drone seen from far away
    const far = clamp(((vis.camD || 1) - 6) / 10, 0, 1);
    marker.position.copy(drone.position);
    marker.material.opacity = far;
    const aa = altLine.geometry.attributes.position;
    aa.setXYZ(0, drone.position.x, drone.position.y - 0.1, drone.position.z);
    aa.setXYZ(1, drone.position.x, heightAt(drone.position.x, drone.position.z) + 0.05, drone.position.z);
    aa.needsUpdate = true;
    altLine.computeLineDistances();
    altLine.material.opacity = 0.55 * far * (S.pos.y > 1 ? 1 : 0);
    // anchors for the labels
    for (const [k2, v] of Object.entries(L)) anchors[k2].copy(v).applyMatrix4(drone.matrixWorld);
    for (const [k2, v] of Object.entries(PL)) anchors[k2].copy(v).applyMatrix4(drone.matrixWorld);
    const c = corners.reduce((a, p) => a.add(p), new V3()).multiplyScalar(0.25);
    anchors.fpc.set(c.x, CANOPY, c.z);
    anchors.gsd.copy(corners[0]).setY(CANOPY);
    anchors.ndviEq.copy(cornersN[2]).setY(CANOPY);
    const lt = S.nTrig ? TRIG[S.nTrig - 1] : TRIG[0];
    anchors.trig.set(lt.x, heightAt(lt.x, lt.z) + 0.18, lt.z);
    const ft = TRIG[Math.max(0, Math.floor(S.nTrig / 2))];
    anchors.ndvi.set(ft.x, heightAt(ft.x, ft.z - 4) + 0.05, ft.z - 4);
  };
  update(at(0), {shell: 'solid', optics: 0, camD: 1});
  return {root, drone, update, anchors, mats, DX, FOOT, ALT};
}
