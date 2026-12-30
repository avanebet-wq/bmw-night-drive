import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getTerrainHeight, getTerrainNormal, WORLD_SIZE } from './terrain.js';

export class CarController {
  constructor(scene, tireTracks, obstacles) {
    this.scene = scene;
    this.tireTracks = tireTracks;
    this.obstacles = obstacles;

    this.root = new THREE.Group();
    this.bodyGroup = new THREE.Group(); // For suspension pitch & roll
    this.root.add(this.bodyGroup);
    scene.add(this.root);

    // Physics state
    this.position = new THREE.Vector3(0, getTerrainHeight(0, 0), 0);
    this.velocity = new THREE.Vector3();
    this.heading = 0; // radians, 0 = +Z
    this.angularVelocity = 0;
    this.steerAngle = 0;
    this.speed = 0;
    this.isDrifting = false;
    this.lightsOn = true;

    // Suspension visual state
    this.pitch = 0;
    this.roll = 0;

    // Wheel offsets (local space, car facing +Z)
    this.wheelOffsets = [
      new THREE.Vector3(-0.88, 0, 1.45),  // Front Left
      new THREE.Vector3(0.88, 0, 1.45),   // Front Right
      new THREE.Vector3(-0.88, 0, -1.45), // Rear Left
      new THREE.Vector3(0.88, 0, -1.45),  // Rear Right
    ];
    this.prevWheelWorld = this.wheelOffsets.map(() => null);

    this.headlights = [];
    this.lightCones = [];
    this.taillight = null;

    this._setupLights();
  }

  async loadModel() {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync('/models/bmw_m5.glb');
    const model = gltf.scene;

    // Compute bounding box to normalize scale & center
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.z);
    const targetLength = 4.9;
    const scale = targetLength / maxDim;
    model.scale.setScalar(scale);

    // Recompute after scaling
    model.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(model);
    const center2 = new THREE.Vector3();
    box2.getCenter(center2);

    model.position.x -= center2.x;
    model.position.z -= center2.z;
    model.position.y -= box2.min.y; // Sit wheels on y = 0

    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          child.material.envMapIntensity = 1.4;
          if (child.material.roughness !== undefined) {
            child.material.roughness = Math.min(child.material.roughness, 0.35);
          }
        }
      }
    });

    this.bodyGroup.add(model);
  }

  _setupLights() {
    // 2 Front Headlights
    const xOffsets = [-0.72, 0.72];
    for (const xOff of xOffsets) {
      const spot = new THREE.SpotLight(0xeef6ff, 45, 75, Math.PI / 5.5, 0.45, 1.3);
      spot.position.set(xOff, 0.75, 2.25);
      spot.castShadow = true;
      spot.shadow.mapSize.set(1024, 1024);
      spot.shadow.camera.near = 0.5;
      spot.shadow.camera.far = 70;

      const target = new THREE.Object3D();
      target.position.set(xOff * 0.8, 0.1, 22);
      this.bodyGroup.add(target);
      spot.target = target;
      this.bodyGroup.add(spot);
      this.headlights.push(spot);

      // Volumetric-style light cone
      const coneGeo = new THREE.ConeGeometry(3.2, 16, 20, 1, true);
      coneGeo.translate(0, -8, 0);
      coneGeo.rotateX(-Math.PI / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.065,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(xOff, 0.72, 2.3);
      this.bodyGroup.add(cone);
      this.lightCones.push(cone);

      // Glowing headlight lens
      const lensGeo = new THREE.SphereGeometry(0.11, 8, 8);
      const lensMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const lens = new THREE.Mesh(lensGeo, lensMat);
      lens.position.set(xOff, 0.72, 2.32);
      this.bodyGroup.add(lens);
      this.lightCones.push(lens);
    }

    // Rear Taillight glow
    this.taillight = new THREE.PointLight(0xff1e1e, 3.5, 10, 1.8);
    this.taillight.position.set(0, 0.85, -2.5);
    this.bodyGroup.add(this.taillight);

    const tailGeo = new THREE.BoxGeometry(0.32, 0.09, 0.06);
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    for (const xOff of [-0.72, 0.72]) {
      const tail = new THREE.Mesh(tailGeo, tailMat);
      tail.position.set(xOff, 0.85, -2.38);
      this.bodyGroup.add(tail);
    }
  }

  toggleLights() {
    this.lightsOn = !this.lightsOn;
    for (const h of this.headlights) h.visible = this.lightsOn;
    for (const c of this.lightCones) c.visible = this.lightsOn;
  }

  reset() {
    this.position.set(0, getTerrainHeight(0, 0), 0);
    this.velocity.set(0, 0, 0);
    this.heading = 0;
    this.angularVelocity = 0;
    this.steerAngle = 0;
    this.speed = 0;
    this.prevWheelWorld.fill(null);
  }

  update(dt, input) {
    dt = Math.min(dt, 0.05);

    const forward = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    const right = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));

    const forwardSpeed = this.velocity.dot(forward);
    const lateralSpeed = this.velocity.dot(right);

    // Acceleration & Braking
    const maxAccel = 24;
    const brakeForce = 32;
    const reverseAccel = 12;

    let accel = 0;
    if (input.gas) {
      accel = maxAccel;
    } else if (input.brake) {
      if (forwardSpeed > 1.0) {
        accel = -brakeForce;
      } else {
        accel = -reverseAccel;
      }
    }

    // Taillight brightness on brake
    if (this.taillight) {
      this.taillight.intensity = input.brake || input.handbrake ? 9.0 : 3.0;
    }

    // Steering
    const targetSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, targetSteer * 0.65, dt * 8);

    const speedFactor = THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 8, 0, 1);
    const turnDir = forwardSpeed >= -0.5 ? 1 : -1;
    const turnRate = this.steerAngle * 2.6 * speedFactor * turnDir;

    this.heading += turnRate * dt;

    // Apply forward acceleration
    const newForward = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    const newRight = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));

    this.velocity.addScaledVector(newForward, accel * dt);

    // Lateral grip (drift when handbrake is pressed or high lateral speed)
    const grip = input.handbrake ? 1.8 : 7.5;
    const latVel = this.velocity.dot(newRight);
    this.velocity.addScaledVector(newRight, -latVel * Math.min(1, grip * dt));

    // Rolling resistance & aerodynamic drag
    const drag = input.handbrake ? 1.4 : 0.45;
    this.velocity.multiplyScalar(Math.max(0, 1 - drag * dt));

    // Cap max speed (~140 km/h -> ~39 m/s)
    if (this.velocity.length() > 39) {
      this.velocity.setLength(39);
    }

    this.speed = this.velocity.length();
    this.isDrifting = Math.abs(latVel) > 4.2 && this.speed > 6;

    // Move car
    this.position.addScaledVector(this.velocity, dt);

    // World boundary
    const bound = WORLD_SIZE * 0.46;
    if (Math.abs(this.position.x) > bound) {
      this.position.x = Math.sign(this.position.x) * bound;
      this.velocity.x *= -0.4;
    }
    if (Math.abs(this.position.z) > bound) {
      this.position.z = Math.sign(this.position.z) * bound;
      this.velocity.z *= -0.4;
    }

    // Obstacle collisions
    const carRadius = 1.6;
    for (const obs of this.obstacles) {
      const dx = this.position.x - obs.x;
      const dz = this.position.z - obs.z;
      const minDist = carRadius + obs.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        this.position.x = obs.x + nx * minDist;
        this.position.z = obs.z + nz * minDist;
        const vn = this.velocity.x * nx + this.velocity.z * nz;
        if (vn < 0) {
          this.velocity.x -= 1.4 * vn * nx;
          this.velocity.z -= 1.4 * vn * nz;
          this.velocity.multiplyScalar(0.7);
        }
      }
    }

    // Terrain height & normal alignment
    const groundY = getTerrainHeight(this.position.x, this.position.z);
    this.position.y = groundY;
    this.root.position.copy(this.position);

    const normal = getTerrainNormal(this.position.x, this.position.z);
    const up = new THREE.Vector3(0, 1, 0);
    const alignQuat = new THREE.Quaternion().setFromUnitVectors(up, normal);
    const headingQuat = new THREE.Quaternion().setFromAxisAngle(up, this.heading);
    this.root.quaternion.copy(alignQuat).multiply(headingQuat);

    // Suspension pitch & roll
    const targetPitch = -accel * 0.0022;
    const targetRoll = -latVel * 0.012;
    this.pitch = THREE.MathUtils.lerp(this.pitch, targetPitch, dt * 8);
    this.roll = THREE.MathUtils.lerp(this.roll, targetRoll, dt * 8);
    this.bodyGroup.rotation.set(this.pitch, 0, this.roll);

    // Emit tire tracks
    if (this.speed > 0.8) {
      const trackOpacity = this.isDrifting || input.handbrake ? 0.72 : 0.28;
      const trackWidth = this.isDrifting || input.handbrake ? 0.28 : 0.21;

      for (let i = 0; i < 4; i++) {
        const worldPos = this.wheelOffsets[i].clone().applyMatrix4(this.root.matrixWorld);
        if (this.prevWheelWorld[i]) {
          if (worldPos.distanceToSquared(this.prevWheelWorld[i]) > 0.12) {
            this.tireTracks.addTrackQuad(this.prevWheelWorld[i], worldPos, trackWidth, trackOpacity);
            this.prevWheelWorld[i].copy(worldPos);
          }
        } else {
          this.prevWheelWorld[i] = worldPos.clone();
        }
      }
    } else {
      this.prevWheelWorld.fill(null);
    }
  }
}
