import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createMeadow } from './terrain.js';
import { TireTracks } from './tireTracks.js';
import { CarController } from './car.js';

// Scene & Fog (Permanent Night)
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040711);
scene.fog = new THREE.FogExp2(0x050914, 0.0155);

// Camera
const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.2,
  350
);

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.appendChild(renderer.domElement);

// Post-processing (Bloom / Glare)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.65, // strength
  0.55, // radius
  0.72  // threshold
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// Night Sky: Stars + Moon
const starCount = 1200;
const starGeo = new THREE.BufferGeometry();
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.random() * Math.PI * 0.45;
  const r = 180;
  starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
  starPos[i * 3 + 1] = r * Math.cos(phi) + 10;
  starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.55, fog: false });
scene.add(new THREE.Points(starGeo, starMat));

const moonMesh = new THREE.Mesh(
  new THREE.SphereGeometry(6.5, 24, 24),
  new THREE.MeshBasicMaterial({ color: 0xe2ecff, fog: false })
);
moonMesh.position.set(-70, 85, -90);
scene.add(moonMesh);

// Lighting (Moonlight + Hemisphere)
const hemiLight = new THREE.HemisphereLight(0x223355, 0x0b140d, 0.55);
scene.add(hemiLight);

const moonLight = new THREE.DirectionalLight(0x8fb4ff, 1.35);
moonLight.position.set(-45, 65, -55);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
moonLight.shadow.camera.near = 5;
moonLight.shadow.camera.far = 200;
const d = 65;
moonLight.shadow.camera.left = -d;
moonLight.shadow.camera.right = d;
moonLight.shadow.camera.top = d;
moonLight.shadow.camera.bottom = -d;
moonLight.shadow.bias = -0.0005;
scene.add(moonLight);
scene.add(moonLight.target);

// Meadow, Tire Tracks & Car
const meadow = createMeadow(scene);
const tireTracks = new TireTracks(scene);
const car = new CarController(scene, tireTracks, meadow.obstacles);

// Input State
const input = {
  gas: false,
  brake: false,
  left: false,
  right: false,
  handbrake: false,
};

let cameraMode = 0; // 0: Chase, 1: Close Chase, 2: Hood

window.addEventListener('keydown', (e) => {
  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      input.gas = true;
      break;
    case 'KeyS':
    case 'ArrowDown':
      input.brake = true;
      break;
    case 'KeyA':
    case 'ArrowLeft':
      input.left = true;
      break;
    case 'KeyD':
    case 'ArrowRight':
      input.right = true;
      break;
    case 'Space':
      input.handbrake = true;
      break;
    case 'KeyL':
      car.toggleLights();
      break;
    case 'KeyC':
      cameraMode = (cameraMode + 1) % 3;
      break;
    case 'KeyR':
      car.reset();
      break;
  }
});

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyW':
    case 'ArrowUp':
      input.gas = false;
      break;
    case 'KeyS':
    case 'ArrowDown':
      input.brake = false;
      break;
    case 'KeyA':
    case 'ArrowLeft':
      input.left = false;
      break;
    case 'KeyD':
    case 'ArrowRight':
      input.right = false;
      break;
    case 'Space':
      input.handbrake = false;
      break;
  }
});

// HUD Buttons
document.getElementById('btn-lights').addEventListener('click', () => car.toggleLights());
document.getElementById('btn-camera').addEventListener('click', () => {
  cameraMode = (cameraMode + 1) % 3;
});
document.getElementById('btn-reset').addEventListener('click', () => car.reset());

// Mobile Touch Bindings
function bindTouch(id, key) {
  const el = document.getElementById(id);
  if (!el) return;
  const on = (e) => {
    e.preventDefault();
    input[key] = true;
    el.classList.add('pressed');
  };
  const off = (e) => {
    e.preventDefault();
    input[key] = false;
    el.classList.remove('pressed');
  };
  el.addEventListener('touchstart', on, { passive: false });
  el.addEventListener('touchend', off, { passive: false });
  el.addEventListener('touchcancel', off, { passive: false });
  el.addEventListener('mousedown', on);
  el.addEventListener('mouseup', off);
  el.addEventListener('mouseleave', off);
}

bindTouch('touch-left', 'left');
bindTouch('touch-right', 'right');
bindTouch('touch-gas', 'gas');
bindTouch('touch-brake', 'brake');
bindTouch('touch-handbrake', 'handbrake');

// Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// HUD Elements
const speedValEl = document.getElementById('speed-val');
const gearValEl = document.getElementById('gear-val');
const driftBadgeEl = document.getElementById('drift-badge');

const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();

function updateCamera(dt) {
  const forward = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
  if (cameraMode === 0) {
    // Smooth Chase
    const desired = car.position.clone().addScaledVector(forward, -7.8).add(new THREE.Vector3(0, 3.2, 0));
    camPos.lerp(desired, 1 - Math.exp(-7 * dt));
    const lookAt = car.position.clone().addScaledVector(forward, 6).add(new THREE.Vector3(0, 1.1, 0));
    camTarget.lerp(lookAt, 1 - Math.exp(-10 * dt));
  } else if (cameraMode === 1) {
    // Low/Close Chase
    const desired = car.position.clone().addScaledVector(forward, -5.6).add(new THREE.Vector3(0, 2.0, 0));
    camPos.lerp(desired, 1 - Math.exp(-9 * dt));
    const lookAt = car.position.clone().addScaledVector(forward, 8).add(new THREE.Vector3(0, 0.9, 0));
    camTarget.lerp(lookAt, 1 - Math.exp(-12 * dt));
  } else {
    // Hood Camera
    const desired = car.position.clone().addScaledVector(forward, 0.8).add(new THREE.Vector3(0, 1.45, 0));
    camPos.copy(desired);
    camTarget.copy(car.position.clone().addScaledVector(forward, 15).add(new THREE.Vector3(0, 1.2, 0)));
  }
  camera.position.copy(camPos);
  camera.lookAt(camTarget);
}

// Start Game
const clock = new THREE.Clock();

car.loadModel().then(() => {
  document.getElementById('loading-screen').classList.add('hidden');
  animate();
}).catch((err) => {
  console.error('Failed to load car model:', err);
  document.querySelector('.loader-sub').textContent = 'Ошибка загрузки модели!';
});

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  const elapsed = clock.getElapsedTime();

  car.update(dt, input);
  meadow.update(elapsed);
  updateCamera(dt);

  // Keep moon shadow frustum centered near car
  moonLight.position.set(car.position.x - 45, 65, car.position.z - 55);
  moonLight.target.position.copy(car.position);

  // Update HUD
  const kmh = Math.round(car.speed * 3.6);
  speedValEl.textContent = kmh;

  const forward = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
  const fwdSpeed = car.velocity.dot(forward);
  if (kmh < 2) {
    gearValEl.textContent = 'N';
  } else if (fwdSpeed < -0.5) {
    gearValEl.textContent = 'R';
  } else {
    const gear = Math.min(6, Math.max(1, Math.ceil(kmh / 24)));
    gearValEl.textContent = gear;
  }

  driftBadgeEl.classList.toggle('active', car.isDrifting);

  composer.render();
}
