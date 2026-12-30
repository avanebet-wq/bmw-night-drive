import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createNightCityEnvMap } from './textures.js';
import { createWinterCity, getStreetInfo } from './city.js';
import { TrafficSystem, RainAndSnowSystem, WheelSpray } from './traffic.js';
import { TireTracks } from './tireTracks.js';
import { CarController } from './car.js';
import { EngineAudio } from './audio.js';

// Renderer optimized for ultra-smooth 60-120 FPS on Android WebView
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = false; // Crisp contact shadows + light pools = 3x FPS boost!
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
document.body.appendChild(renderer.domElement);

// Scene & Atmospheric Night Fog
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b111d);
scene.fog = new THREE.FogExp2(0x101829, 0.0112);

// Procedural night city PMREM environment map for real-time PBR reflections on paint, glass & wet puddles!
scene.environment = createNightCityEnvMap(renderer);

const camera = new THREE.PerspectiveCamera(
  62,
  window.innerWidth / window.innerHeight,
  0.2,
  240
);

// Optional Bloom composer (OFF by default for max FPS — crisp additive glare sprites are always active!)
let bloomEnabled = false;
let composer = null;
function ensureComposer() {
  if (composer) return composer;
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.42,
    0.42,
    0.72
  ));
  composer.addPass(new OutputPass());
  return composer;
}

// Fast 2-light setup (minimal fragment shader cost!)
const hemiLight = new THREE.HemisphereLight(0x6c88b5, 0x1d2430, 1.05);
scene.add(hemiLight);

const moonLight = new THREE.DirectionalLight(0xb5d0ff, 1.45);
moonLight.position.set(-40, 65, -35);
scene.add(moonLight);

// City, Traffic, Rain/Snow, Spray, Tracks & BMW M5
const city = createWinterCity(scene);
const traffic = new TrafficSystem(scene, city.glowTex, city.streakTex);
const weather = new RainAndSnowSystem(scene, 650, 500);
const wheelSpray = new WheelSpray(scene, 200);
const tireTracks = new TireTracks(scene, 1400);
const car = new CarController(scene, tireTracks, city.obstacles, wheelSpray, city.glowTex, city.streakTex);
const audio = new EngineAudio();

// Input state
const input = { gas: false, brake: false, left: false, right: false, handbrake: false };
let cameraMode = 0;
let paused = false;

window.addEventListener('keydown', (e) => {
  switch (e.code) {
    case 'KeyW': case 'ArrowUp': input.gas = true; break;
    case 'KeyS': case 'ArrowDown': input.brake = true; break;
    case 'KeyA': case 'ArrowLeft': input.left = true; break;
    case 'KeyD': case 'ArrowRight': input.right = true; break;
    case 'Space': input.handbrake = true; break;
    case 'KeyL': toggleLightsUI(); break;
    case 'KeyC': cameraMode = (cameraMode + 1) % 3; break;
    case 'KeyR': car.reset(); break;
    case 'Escape': setPaused(!paused); break;
  }
});
window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'KeyW': case 'ArrowUp': input.gas = false; break;
    case 'KeyS': case 'ArrowDown': input.brake = false; break;
    case 'KeyA': case 'ArrowLeft': input.left = false; break;
    case 'KeyD': case 'ArrowRight': input.right = false; break;
    case 'Space': input.handbrake = false; break;
  }
});

function bindTouch(id, key) {
  const el = document.getElementById(id);
  if (!el) return;
  const on = (e) => { e.preventDefault(); input[key] = true; el.classList.add('pressed'); };
  const off = (e) => { e.preventDefault(); input[key] = false; el.classList.remove('pressed'); };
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

const btnSound = document.getElementById('btn-sound');
const btnLights = document.getElementById('btn-lights');
const btnCamera = document.getElementById('btn-camera');
const btnPause = document.getElementById('btn-pause');
const pauseOverlay = document.getElementById('pause-overlay');
const btnResume = document.getElementById('btn-resume');
const btnReset = document.getElementById('btn-reset');
const btnToggleBloom = document.getElementById('btn-toggle-bloom');
btnToggleBloom.textContent = 'Блики (Bloom): ВЫКЛ';

function toggleLightsUI() {
  btnLights.classList.toggle('active', car.toggleLights());
}
function setPaused(val) {
  paused = val;
  pauseOverlay.classList.toggle('hidden', !paused);
}

btnSound.addEventListener('click', () => btnSound.classList.toggle('active', audio.toggle()));
btnLights.addEventListener('click', toggleLightsUI);
btnCamera.addEventListener('click', () => { cameraMode = (cameraMode + 1) % 3; });
btnPause.addEventListener('click', () => setPaused(!paused));
btnResume.addEventListener('click', () => setPaused(false));
btnReset.addEventListener('click', () => { car.reset(); setPaused(false); });
btnToggleBloom.addEventListener('click', () => {
  bloomEnabled = !bloomEnabled;
  btnToggleBloom.textContent = `Блики (Bloom): ${bloomEnabled ? 'ВКЛ' : 'ВЫКЛ'}`;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
});

const speedValEl = document.getElementById('speed-val');
const gearValEl = document.getElementById('gear-val');
const rpmFillEl = document.getElementById('rpm-fill');
const streetInfoEl = document.getElementById('street-info');
const fpsValEl = document.getElementById('fps-val');

const camPos = new THREE.Vector3(2.8, 3.0, 26);
const camTarget = new THREE.Vector3(2.8, 1.0, 10);

function updateCamera(dt) {
  const forward = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
  if (cameraMode === 0) {
    const desired = car.position.clone().addScaledVector(forward, -7.2).add(new THREE.Vector3(0, 2.85, 0));
    camPos.lerp(desired, 1 - Math.exp(-8 * dt));
    const lookAt = car.position.clone().addScaledVector(forward, 7).add(new THREE.Vector3(0, 1.15, 0));
    camTarget.lerp(lookAt, 1 - Math.exp(-11 * dt));
  } else if (cameraMode === 1) {
    const desired = car.position.clone().addScaledVector(forward, -5.4).add(new THREE.Vector3(0, 1.85, 0));
    camPos.lerp(desired, 1 - Math.exp(-10 * dt));
    const lookAt = car.position.clone().addScaledVector(forward, 8.5).add(new THREE.Vector3(0, 0.9, 0));
    camTarget.lerp(lookAt, 1 - Math.exp(-12 * dt));
  } else {
    camPos.copy(car.position.clone().addScaledVector(forward, 0.85).add(new THREE.Vector3(0, 1.42, 0)));
    camTarget.copy(car.position.clone().addScaledVector(forward, 16).add(new THREE.Vector3(0, 1.15, 0)));
  }
  camera.position.copy(camPos);
  camera.lookAt(camTarget);
}

let lastTime = performance.now();
let elapsed = 0;
let fpsFrames = 0;
let fpsTimer = 0;
let hudTick = 0;

car.loadModel().then(() => {
  document.getElementById('loading-screen').classList.add('hidden');
  lastTime = performance.now();
  requestAnimationFrame(animate);
}).catch((err) => {
  console.error('Model load error:', err);
  document.querySelector('.loader-sub').textContent = 'Ошибка загрузки модели!';
});

function animate(now) {
  requestAnimationFrame(animate);

  const rawDt = (now - lastTime) * 0.001;
  lastTime = now;
  const dt = Math.min(rawDt, 0.05);

  fpsFrames++;
  fpsTimer += rawDt;
  if (fpsTimer >= 0.5) {
    fpsValEl.textContent = Math.round(fpsFrames / fpsTimer);
    fpsFrames = 0;
    fpsTimer = 0;
  }

  if (!paused) {
    elapsed += dt;
    car.update(dt, input);
    traffic.update(dt, car.position, car.velocity);
    city.update(elapsed);
    weather.update(dt, car.position);
    wheelSpray.update(dt);
    audio.update(car.speed, input.gas);
    updateCamera(dt);

    hudTick += dt;
    if (hudTick > 0.06) {
      hudTick = 0;
      const kmh = Math.round(car.speed * 3.6);
      speedValEl.textContent = String(kmh).padStart(2, '0');
      const forward = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
      const fwdSpeed = car.velocity.dot(forward);
      if (kmh < 2) gearValEl.textContent = 'N';
      else if (fwdSpeed < -0.5) gearValEl.textContent = 'R';
      else gearValEl.textContent = String(Math.min(6, Math.max(1, Math.ceil(kmh / 25))));
      rpmFillEl.style.width = `${Math.min(100, ((kmh % 25) / 25) * 85 + (kmh > 2 ? 15 : 0))}%`;
      streetInfoEl.textContent = getStreetInfo(car.position.x, car.position.z);
    }
  }

  if (bloomEnabled) {
    ensureComposer().render();
  } else {
    renderer.render(scene, camera);
  }
}
