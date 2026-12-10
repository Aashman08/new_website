// Drone NDVI teardown · the stage: renderer, a studio-lit drone on pure black, the field as the user's own photographs (unlit,
// in their own colours). No glow pass: embedded in the page it halved the frame rate on an M1 Pro (see the QuantumViz sim).
import * as THREE from 'three';
import {buildMachine} from './machine.js';
import {C} from './params.js';

const V3 = THREE.Vector3;

export function createStage(canvas, textures) {
  // the frame is not kept (keeping it costs every frame on tile-based GPUs); the canvas smooths its own edges
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance'});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.bg);
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.01, 600);

  const machine = buildMachine(textures);
  scene.add(machine.root);

  // ---------------------------------------------------------------------------------------------- lights: a studio on black
  const key = new THREE.DirectionalLight('#fff6e6', 2.4);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {left: -0.45, right: 0.45, top: 0.45, bottom: -0.45, near: 0.1, far: 6});
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.002;
  const rim = new THREE.DirectionalLight(C.sky, 1.6);
  const fill = new THREE.HemisphereLight('#f4f8ff', '#4f6a3a', 0.55);   // sky above, the prairie's green bounced from below
  scene.add(key, key.target, rim, rim.target, fill);
  // the environment the white shell reflects: soft boxes above and to the sides, green below
  const pm = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  env.background = new THREE.Color('#020202');
  const box = (w, h, pos, col, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide}));
    m.position.copy(pos);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  box(10, 10, new V3(0, 14, 2), '#ffffff', 2.4);
  box(2.5, 14, new V3(-12, 3, 6), '#fff2dc', 2.6);
  box(2.5, 14, new V3(12, 2, -2), C.sky, 2.0);
  box(16, 16, new V3(0, -10, 0), '#6c8a40', 0.5);
  scene.environment = pm.fromScene(env, 0.02).texture;
  scene.environmentIntensity = 0.9;

  // ---------------------------------------------------------------------------------------------- size, camera, projection
  const size = {w: 1600, h: 900};
  const resize = (w, h, pr) => {
    size.w = w;
    size.h = h;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const tgt = new V3();
  // cam: target (tx, ty, tz), azimuth from +z toward +x (radians), elevation, distance (m)
  const frame = (S, vis, cam) => {
    machine.update(S, vis);
    tgt.set(cam.tx, cam.ty, cam.tz);
    camera.position.set(cam.tx + cam.d * Math.cos(cam.el) * Math.sin(cam.az), cam.ty + cam.d * Math.sin(cam.el), cam.tz + cam.d * Math.cos(cam.el) * Math.cos(cam.az));
    camera.lookAt(tgt);
    // near and far follow the distance: from a close-up of a camera board (a few cm) to the whole field (100 m)
    const near = Math.min(1, Math.max(0.003, cam.d * 0.02));
    const far = Math.max(400, cam.d * 12);
    if (camera.near !== near || camera.far !== far) {
      camera.near = near;
      camera.far = far;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    // the key light and its shadow follow the drone (only the drone casts and takes shadows: the field is a photograph)
    const d = machine.drone.position;
    key.target.position.copy(d);
    key.position.copy(d).add(new V3(-1.2, 2.2, 1.6));
    rim.target.position.copy(d);
    rim.position.copy(d).add(new V3(1.8, 0.7, -2.0));
    renderer.setRenderTarget(null);   // (straight to the screen; reset first, or a frame can land in a buffer the warm-up left bound)
    renderer.render(scene, camera);
  };
  const pv = new V3();
  const project = (p) => {
    pv.set(p.x, p.y, p.z).project(camera);
    return {x: (pv.x * 0.5 + 0.5) * size.w, y: (-pv.y * 0.5 + 0.5) * size.h, visible: pv.z < 1 && pv.z > -1, z: pv.z};
  };
  const setQuality = ({shadow}) => {
    if (shadow !== undefined) {
      renderer.shadowMap.enabled = shadow > 0;
      if (shadow > 0) key.shadow.mapSize.set(shadow, shadow);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    }
  };
  return {renderer, scene, camera, machine, key, resize, frame, project, size, setQuality};
}
