import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getTerrainHeight, CITY_HALF } from './city.js';

export class CarController {
  constructor(scene, tireTracks, obstacles, wheelSpray) {
    this.scene = scene;
    this.tireTracks = tireTracks;
    this.obstacles = obstacles;
    this.wheelSpray = wheelSpray;

    this.root = new THREE.Group();
    this.bodyGroup = new THREE.Group();
    this.root.add(this.bodyGroup);
    scene.add(this.root);

    // Spawn facing down main avenue toward glowing star streetlights & crosswalk
    this.position = new THREE.Vector3(2.8, getTerrainHeight(2.8, 18), 18);
    this.velocity = new THREE.Vector3();
    this.heading = Math.PI; // facing -Z toward ↑ ЦЕНТР & glowing avenue
    this.steerAngle = 0;
    this.speed = 0;
    this.isDrifting = false;
    this.lightsOn = true;

    this.pitch = 0;
    this.roll = 0;

    this.wheelOffsets = [
      new THREE.Vector3(-0.88, 0, 1.45),
      new THREE.Vector3(0.88, 0, 1.45),
      new THREE.Vector3(-0.88, 0, -1.45),
      new THREE.Vector3(0.88, 0, -1.45),
    ];
    this.prevWheelWorld = this.wheelOffsets.map(() => null);

    this.headlights = [];
    this.lightCones = [];
    this.taillight = null;
    this.brakeMats = [];

    this._setupLights();
  }

  async loadModel() {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync('/models/bmw_m5.glb');
    const model = gltf.scene;

    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);

    const maxDim = Math.max(size.x, size.z);
    const scale = 4.9 / maxDim;
    model.scale.setScalar(scale);

    model.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(model);
    const center2 = new THREE.Vector3();
    box2.getCenter(center2);

    model.position.x -= center2.x;
    model.position.z -= center2.z;
    model.position.y -= box2.min.y;

    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.material) {
          child.material.envMapIntensity = 1.65;
          if (child.material.roughness !== undefined) {
            child.material.roughness = Math.min(child.material.roughness, 0.28);
          }
        }
      }
    });

    this.bodyGroup.add(model);
  }

  _setupLights() {
    const xOffsets = [-0.72, 0.72];
    for (const xOff of xOffsets) {
      const spot = new THREE.SpotLight(0xeef6ff, 58, 85, Math.PI / 5.2, 0.45, 1.25);
      spot.position.set(xOff, 0.74, 2.25);
      spot.castShadow = false; // keeps FPS super high on mobile

      const target = new THREE.Object3D();
      target.position.set(xOff * 0.75, 0.05, 24);
      this.bodyGroup.add(target);
      spot.target = target;
      this.bodyGroup.add(spot);
      this.headlights.push(spot);

      // Volumetric headlight beam cone
      const coneGeo = new THREE.ConeGeometry(3.4, 18, 16, 1, true);
      coneGeo.translate(0, -9, 0);
      coneGeo.rotateX(-Math.PI / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.075,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(xOff, 0.72, 2.3);
      this.bodyGroup.add(cone);
      this.lightCones.push(cone);

      const lens = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      lens.position.set(xOff, 0.72, 2.32);
      this.bodyGroup.add(lens);
      this.lightCones.push(lens);
    }

    // Rear red taillight glow
    this.taillight = new THREE.PointLight(0xff1e1e, 4.5, 12, 1.6);
    this.taillight.position.set(0, 0.82, -2.55);
    this.bodyGroup.add(this.taillight);

    const tailGeo = new THREE.BoxGeometry(0.38, 0.09, 0.06);
    for (const xOff of [-0.72, 0.72]) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
      const tail = new THREE.Mesh(tailGeo, mat);
      tail.position.set(xOff, 0.86, -2.38);
      this.bodyGroup.add(tail);
      this.brakeMats.push(mat);
    }
  }

  toggleLights() {
    this.lightsOn = !this.lightsOn;
    for (const h of this.headlights) h.visible = this.lightsOn;
    for (const c of this.lightCones) c.visible = this.lightsOn;
    return this.lightsOn;
  }

  reset() {
    this.position.set(2.8, 0, 18);
    this.velocity.set(0, 0, 0);
    this.heading = Math.PI;
    this.steerAngle = 0;
    this.speed = 0;
    this.prevWheelWorld.fill(null);
  }

  update(dt, input) {
    dt = Math.min(dt, 0.05);

    const forward = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    const forwardSpeed = this.velocity.dot(forward);

    const maxAccel = 26;
    const brakeForce = 34;
    const reverseAccel = 14;

    let accel = 0;
    if (input.gas) {
      accel = maxAccel;
    } else if (input.brake) {
      accel = forwardSpeed > 1.0 ? -brakeForce : -reverseAccel;
    }

    const braking = input.brake || input.handbrake;
    if (this.taillight) {
      this.taillight.intensity = braking ? 11.0 : 4.2;
    }
    for (const m of this.brakeMats) {
      m.color.setHex(braking ? 0xff4444 : 0xcc1111);
    }

    const targetSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, targetSteer * 0.65, dt * 8.5);

    const speedFactor = THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 7.5, 0, 1);
    const turnDir = forwardSpeed >= -0.5 ? 1 : -1;
    this.heading += this.steerAngle * 2.55 * speedFactor * turnDir * dt;

    const newForward = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    const newRight = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));

    this.velocity.addScaledVector(newForward, accel * dt);

    // Slippery winter road grip + drift on handbrake
    const grip = input.handbrake ? 1.4 : 4.8;
    const latVel = this.velocity.dot(newRight);
    this.velocity.addScaledVector(newRight, -latVel * Math.min(1, grip * dt));

    const drag = input.handbrake ? 1.3 : 0.42;
    this.velocity.multiplyScalar(Math.max(0, 1 - drag * dt));

    // Cap max speed (~150 km/h -> 41.6 m/s)
    if (this.velocity.length() > 41.6) {
      this.velocity.setLength(41.6);
    }

    this.speed = this.velocity.length();
    this.isDrifting = Math.abs(latVel) > 3.6 && this.speed > 5.5;

    this.position.addScaledVector(this.velocity, dt);

    // World bounds
    const bound = CITY_HALF - 4;
    if (Math.abs(this.position.x) > bound) {
      this.position.x = Math.sign(this.position.x) * bound;
      this.velocity.x *= -0.35;
    }
    if (Math.abs(this.position.z) > bound) {
      this.position.z = Math.sign(this.position.z) * bound;
      this.velocity.z *= -0.35;
    }

    // Building AABB collisions
    const carR = 1.65;
    for (const box of this.obstacles) {
      const cx = THREE.MathUtils.clamp(this.position.x, box.minX, box.maxX);
      const cz = THREE.MathUtils.clamp(this.position.z, box.minZ, box.maxZ);
      const dx = this.position.x - cx;
      const dz = this.position.z - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < carR * carR && dSq > 0.00001) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        this.position.x = cx + nx * carR;
        this.position.z = cz + nz * carR;
        const vn = this.velocity.x * nx + this.velocity.z * nz;
        if (vn < 0) {
          this.velocity.x -= 1.3 * vn * nx;
          this.velocity.z -= 1.3 * vn * nz;
          this.velocity.multiplyScalar(0.75);
        }
      }
    }

    this.root.position.set(this.position.x, 0, this.position.z);
    this.root.rotation.set(0, this.heading, 0);

    // Suspension pitch & roll
    this.pitch = THREE.MathUtils.lerp(this.pitch, -accel * 0.0022, dt * 8);
    this.roll = THREE.MathUtils.lerp(this.roll, -latVel * 0.013, dt * 8);
    this.bodyGroup.rotation.set(this.pitch, 0, this.roll);

    // Tire tracks + snowy wheel spray
    if (this.speed > 0.9) {
      const trackOpacity = this.isDrifting || input.handbrake ? 0.68 : 0.25;
      const trackWidth = this.isDrifting || input.handbrake ? 0.28 : 0.2;

      for (let i = 0; i < 4; i++) {
        const wp = this.wheelOffsets[i].clone().applyMatrix4(this.root.matrixWorld);
        if (this.prevWheelWorld[i]) {
          if (wp.distanceToSquared(this.prevWheelWorld[i]) > 0.14) {
            this.tireTracks.addTrackQuad(this.prevWheelWorld[i], wp, trackWidth, trackOpacity);
            this.prevWheelWorld[i].copy(wp);
          }
        } else {
          this.prevWheelWorld[i] = wp.clone();
        }

        // Emit snow/water spray behind rear wheels when fast or drifting
        if (i >= 2 && this.wheelSpray && (this.isDrifting || this.speed > 10)) {
          this.wheelSpray.emit(
            wp.x,
            0.05,
            wp.z,
            -this.velocity.x * 0.25,
            0.4,
            -this.velocity.z * 0.25
          );
        }
      }
    } else {
      this.prevWheelWorld.fill(null);
    }
  }
}
