// Quantum-computer teardown · the stage: renderer, studio lights and environment for the dark look (a black ground with
// warm soft boxes, as in the reference photo) and the light look (the skill's pale studio), bloom for the pulses.
// frame(cam) draws one frame; setTheme(name) switches ground, lights, environment and tone together.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {buildMachine} from './machine.js';
import {THEMES} from './params.js';

const V3 = THREE.Vector3;
const FLOOR_Y = -1.22;
const CENTRE = new V3(0, -0.55, 0);

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance'});   // (live page: the frame is not kept; keeping it costs every frame on tile-based GPUs such as Apple's)
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 16 / 9, 0.004, 40);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, samples: 4}));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.6, 0.85);
  { const full = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => full(Math.max(4, Math.round(w / 2)), Math.max(4, Math.round(h / 2))); }   // the glow is worked out at half resolution: it is soft anyway, and at full resolution it cost most of each frame
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const machine = buildMachine();
  scene.add(machine.root);

  // ---------------------------------------------------------------------------------------------- lights
  const key = new THREE.DirectionalLight('#fff3dc', 2.6);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {left: -0.9, right: 0.9, top: 1.0, bottom: -1.0, near: 0.5, far: 9});
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 10;
  key.shadow.blurSamples = 20;
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.003;
  key.position.copy(CENTRE).add(new V3(-1.5, 2.3, 2.0));
  key.target.position.copy(CENTRE);
  const rim = new THREE.DirectionalLight('#9bbfe0', 3.2);
  rim.position.copy(CENTRE).add(new V3(1.8, 0.8, -2.2));
  rim.target.position.copy(CENTRE);
  const hemi = new THREE.HemisphereLight('#ffffff', '#3a3026', 0.2);
  // the warm glow inside the chandelier in the reference photo: a lamp among the tiers (the dark look only)
  const lamp = new THREE.PointLight('#ffb15c', 0, 2.2, 1.6);
  lamp.position.set(0, -0.62, 0.05);
  scene.add(key, key.target, rim, rim.target, hemi, lamp);
  // the shadow catcher on the floor (the light look)
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({color: '#4c5560', opacity: 0.2, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8}));
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = FLOOR_Y;
  shade.receiveShadow = true;
  scene.add(shade);

  // ---------------------------------------------------------------------------------------------- environments
  const pm = new THREE.PMREMGenerator(renderer);
  const envs = {};
  const makeEnv = (name) => {
    const env = new THREE.Scene();
    env.background = new THREE.Color(name === 'dark' ? '#050403' : '#d9dadd');
    const box = (w, h, pos, col, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide}));
      m.position.copy(pos);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    if (name === 'dark') {
      box(10, 10, new V3(0, 14, 2), '#ffe2b0', 3.6);
      box(2.5, 14, new V3(-12, 3, 6), '#ffd9a0', 4.0);
      box(2.5, 14, new V3(12, 2, -2), '#9fc4e6', 3.0);
      box(14, 1.2, new V3(0, 1, 14), '#ffcf8a', 2.4);
      box(6, 6, new V3(0, -8, 0), '#ff9a40', 1.0);
    } else {
      box(12, 12, new V3(0, 14, 2), '#ffffff', 2.6);
      box(3, 14, new V3(-12, 4, 6), '#ffffff', 3.4);
      box(3, 14, new V3(12, 4, -4), '#ffffff', 2.2);
      box(18, 2, new V3(0, 2, 14), '#ffffff', 1.6);
      const g = new THREE.Mesh(new THREE.CircleGeometry(40, 32), new THREE.MeshBasicMaterial({color: '#c9cacd', side: THREE.DoubleSide}));
      g.rotation.x = -Math.PI / 2;
      g.position.y = -2;
      env.add(g);
    }
    return pm.fromScene(env, 0.02).texture;
  };
  const gradient = () => {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 512;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#f3f3f4');
    gr.addColorStop(0.55, '#e9eaec');
    gr.addColorStop(1, '#dedfe2');
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 512);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  let lightBg = null;
  let theme = 'dark';
  const setTheme = (name) => {
    theme = name;
    const t = THEMES[name];
    envs[name] = envs[name] || makeEnv(name);
    scene.environment = envs[name];
    scene.environmentIntensity = t.envI;
    if (name === 'dark') {
      scene.background = new THREE.Color('#000000');   // pure black, the QuantumViz page's own ground, so the embed has no edge
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      key.color.set('#fff0d6');
      rim.color.set('#8fb6da');
      lamp.intensity = 0.16;
    } else {
      lightBg = lightBg || gradient();
      scene.background = lightBg;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.toneMappingExposure = 1.0;
      key.color.set('#ffffff');
      rim.color.set('#ffffff');
      lamp.intensity = 0;
    }
    key.intensity = t.key;
    rim.intensity = t.rim;
    hemi.intensity = t.hemi;
    bloom.strength = t.bloom;
    shade.visible = name === 'light';
    machine.setTheme(name);
  };
  setTheme('dark');

  // ---------------------------------------------------------------------------------------------- size, camera, projection
  const size = {w: 1600, h: 900, sx: 0, sy: 0};
  const resize = (w, h, pr) => {
    size.w = w;
    size.h = h;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const tgt = new V3();
  // cam: target (tx, ty, tz), azimuth from +z toward +x (radians), elevation, distance (metres), sx / sy screen shift (px)
  const frame = (S, vis, cam) => {
    machine.update(S, vis);
    tgt.set(cam.tx, cam.ty, cam.tz);
    camera.position.set(cam.tx + cam.d * Math.cos(cam.el) * Math.sin(cam.az), cam.ty + cam.d * Math.sin(cam.el), cam.tz + cam.d * Math.cos(cam.el) * Math.cos(cam.az));
    camera.lookAt(tgt);
    camera.setViewOffset(size.w, size.h, -(cam.sx || 0), -(cam.sy || 0), size.w, size.h);
    camera.updateMatrixWorld();
    // the shadow follows what is being looked at, tighter when it is close
    const close = Math.min(1, cam.d / 1.2);
    const half = 0.12 + 0.88 * close;
    Object.assign(key.shadow.camera, {left: -half, right: half, top: half * 1.1, bottom: -half * 1.1});
    key.shadow.camera.updateProjectionMatrix();
    key.target.position.copy(tgt);
    key.position.copy(tgt).add(new V3(-1.5, 2.3, 2.0));
    if (bloom.enabled) composer.render();
    else { renderer.setRenderTarget(null); renderer.render(scene, camera); }   // (no glow: straight to the screen, skipping the full-screen passes; the target is reset first, or the frame lands in a buffer left bound by the warm-up)
  };
  const pv = new V3();
  const project = (p) => {
    pv.set(p.x, p.y, p.z).project(camera);
    return {x: (pv.x * 0.5 + 0.5) * size.w, y: (-pv.y * 0.5 + 0.5) * size.h, visible: pv.z < 1, z: pv.z};
  };
  const setQuality = ({samples, shadow, bloom: b}) => {
    if (samples !== undefined) {
      for (const t of [composer.renderTarget1, composer.renderTarget2]) {
        t.samples = samples;
        t.dispose();
      }
    }
    if (shadow !== undefined) {
      renderer.shadowMap.enabled = shadow > 0;
      if (shadow > 0) key.shadow.mapSize.set(shadow, shadow);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    }
    if (b !== undefined) bloom.enabled = !!b;
  };
  return {renderer, scene, camera, composer, machine, key, resize, frame, project, size, setTheme, setQuality, get theme() { return theme; }};
}
