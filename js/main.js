import * as THREE from 'three';
import { CONFIG } from './config.js';
import { initInput, readInput } from './input.js';
import { Car } from './car.js';
import { buildCity } from './city.js';
import { Coins } from './coins.js';
import { followCamera } from './camera.js';
import { initHUD } from './hud.js';

// --- Renderer ---
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

// --- Scene + sky/fog ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd3ff);
scene.fog = new THREE.Fog(0x9fd3ff, 45, 120);

// --- Camera ---
const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, window.innerWidth / window.innerHeight, 0.5, 400);
camera.position.set(0, 26, 20);
camera.lookAt(0, 0, 0);

// --- Lights ---
const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x4a5a3a, 0.9);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff3d6, 1.15);
sun.position.set(18, 30, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
// shadow frustum sized around the playfield
const SH = 46;
sun.shadow.camera.left = -SH;
sun.shadow.camera.right = SH;
sun.shadow.camera.top = SH;
sun.shadow.camera.bottom = -SH;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 120;
scene.add(sun);
scene.add(sun.target);

// --- City ---
const city = buildCity(CONFIG);
scene.add(city.group);

// --- Car ---
const START = { x: 0, z: -30, heading: 0 }; // on the vertical road at x=0, facing +Z
const car = new Car(scene);
car.reset(START.x, START.z, START.heading);

// --- Coins ---
let hud = null; // wired after state is known
const coins = new Coins(
  scene,
  city,
  CONFIG,
  (collected, total) => {
    if (hud) hud.setScore(collected, total);
    if (total > 0 && collected >= total) win();
  },
  { x: START.x, z: START.z, r: 7 }
);

// --- Collision: circle (car) vs building AABBs + outer bounds ---
function resolveCollision(x, z) {
  const r = CONFIG.car.radius;
  const b = city.bounds;
  let hit = false;

  // outer bounds clamp
  if (x < b.minX) { x = b.minX; hit = true; }
  if (x > b.maxX) { x = b.maxX; hit = true; }
  if (z < b.minZ) { z = b.minZ; hit = true; }
  if (z > b.maxZ) { z = b.maxZ; hit = true; }

  // buildings: push out from the closest AABB
  for (const c of city.colliders) {
    // closest point on the box to the car center
    const px = Math.max(c.minX, Math.min(x, c.maxX));
    const pz = Math.max(c.minZ, Math.min(z, c.maxZ));
    let dx = x - px;
    let dz = z - pz;
    let distSq = dx * dx + dz * dz;
    if (distSq < r * r) {
      let dist = Math.sqrt(distSq);
      if (dist > 1e-5) {
        const push = (r - dist);
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      } else {
        // car center inside the box: push out along the axis of least penetration
        const left = x - c.minX, right = c.maxX - x;
        const near = z - c.minZ, far = c.maxZ - z;
        const m = Math.min(left, right, near, far);
        if (m === left) x = c.minX - r;
        else if (m === right) x = c.maxX + r;
        else if (m === near) z = c.minZ - r;
        else z = c.maxZ + r;
      }
      hit = true;
    }
  }
  return { x, z, hit };
}

// --- Game state ---
let state = 'start'; // 'start' | 'playing' | 'win'
let elapsed = 0;
let startTime = 0;

function setBodyState() {
  document.body.classList.toggle('state-start', state === 'start');
}

function startGame() {
  car.reset(START.x, START.z, START.heading);
  coins.reset();
  elapsed = 0;
  startTime = performance.now();
  state = 'playing';
  setBodyState();
  if (hud) {
    hud.setScore(0, coins.total);
    hud.setSpeed(0);
    hud.hideOverlays();
  }
}

function win() {
  if (state === 'win') return;
  state = 'win';
  setBodyState();
  elapsed = (performance.now() - startTime) / 1000;
  if (hud) hud.showWin(elapsed);
}

function restart() {
  startGame();
}

hud = initHUD(startGame, restart);

// --- Input ---
initInput();

// --- Resize ---
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 200));

// --- Animation loop ---
const clock = new THREE.Clock();
function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);

  if (state === 'playing') {
    const input = readInput();
    const { nx, nz } = car.update(dt, input, CONFIG);
    const { x, z, hit } = resolveCollision(nx, nz);
    car.position.set(x, 0, z);
    if (hit) car.speed *= 0.35; // small speed penalty on impact
    car.group.position.copy(car.position);

    coins.update(dt, car.position);

    elapsed = (performance.now() - startTime) / 1000;
    hud.setScore(coins.collected, coins.total);
    hud.setSpeed(Math.abs(car.speed) * 3.6);
  } else if (state === 'start') {
    coins.update(dt, { x: -999, z: -999 }); // keep coins spinning for the menu backdrop
  }

  // keep sun + shadow frustum tracking the car for crisp local shadows
  sun.position.set(car.position.x + 18, 30, car.position.z + 12);
  sun.target.position.set(car.position.x, 0, car.position.z);

  followCamera(camera, car, CONFIG, dt, state);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(animate);

// Kick things off on the menu backdrop
hud.showStart();
hud.setScore(0, coins.total);
