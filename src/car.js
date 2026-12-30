import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getTerrainHeight, CITY_HALF } from './city.js';

export class CarController {
  constructor(scene, tireTracks, obstacles, wheelSpray, glowTex, streakTex) {
    this.scene = scene;
    this.tireTracks = tireTracks;
    this.obstacles = obstacles;
    this.wheelSpray = wheelSpray;
    this.glowTex = glowTex;
    this.streakTex = streakTex;

    this.root = new THREE.Group();
    this.bodyGroup = new THREE.Group();
    this.root.add(this.bodyGroup);
    scene.add(this.root);

    this.position = new THREE.Vector3(2.8, getTerrainHeight(2.8, 18), 18);
    this.velocity = new THREE.Vector3();
    this.heading = Math.PI;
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

    this.lightObjects = [];
    this.brakeMats = [];
    this.brakeSprites = [];
    this.rearRefl = null;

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

    // Upgrade PBR materials distinctly: paint (glossy clearcoat), glass (mirror dark), tires (matte rubber), rims (metal)
    model.traverse((child) => {
      if (child.isMesh && child.material) {
        child.castShadow = true;
        child.receiveShadow = false;
        const n = (child.name + ' ' + (child.material.name || '')).toLowerCase();

        if (n.includes('tyre') || n.includes('tire') || n.includes('rubber')) {
          child.material.roughness = 0.88;
          child.material.metalness = 0.05;
          child.material.envMapIntensity = 0.5;
        } else if (n.includes('glass') || n.includes('window') || n.includes('windscreen')) {
          child.material.roughness = 0.06;
          child.material.metalness = 0.25;
          child.material.envMapIntensity = 2.4;
        } else if (n.includes('wheel') || n.includes('rim') || n.includes('rotor') || n.includes('chrome')) {
          child.material.roughness = 0.24;
          child.material.metalness = 0.85;
          child.material.envMapIntensity = 2.0;
        } else if (n.includes('light')) {
          child.material.emissive = new THREE.Color(0xfff4dd);
          child.material.emissiveIntensity = 0.9;
        } else {
          // Body paint: glossy automotive clearcoat look!
          child.material.roughness = 0.22;
          child.material.metalness = 0.55;
          child.material.envMapIntensity = 2.1;
        }
        child.material.needsUpdate = true;
      }
    });

    this.bodyGroup.add(model);
  }

  _setupLights() {
    // Ground contact shadow + wet road glossy headlight/taillight reflections (ZERO GPU light cost!)
    const shadowQuad = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 5.6),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      })
    );
    shadowQuad.rotation.x = -Math.PI / 2;
    shadowQuad.position.y = 0.03;
    this.root.add(shadowQuad);

    const headPool = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 22.0),
      new THREE.MeshBasicMaterial({
        map: this.streakTex,
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    headPool.rotation.x = -Math.PI / 2;
    headPool.position.set(0, 0.035, 11.8);
    this.bodyGroup.add(headPool);
    this.lightObjects.push(headPool);

    // Front headlights + additive glare sprites + volumetric beams
    for (const xOff of [-0.72, 0.72]) {
      const coneGeo = new THREE.ConeGeometry(3.2, 16, 14, 1, true);
      coneGeo.translate(0, -8, 0);
      coneGeo.rotateX(-Math.PI / 2);
      const cone = new THREE.Mesh(
        coneGeo,
        new THREE.MeshBasicMaterial({
          color: 0xdbeafe,
          transparent: true,
          opacity: 0.085,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        })
      );
      cone.position.set(xOff, 0.72, 2.3);
      this.bodyGroup.add(cone);
      this.lightObjects.push(cone);

      const lens = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      lens.position.set(xOff, 0.72, 2.32);
      this.bodyGroup.add(lens);
      this.lightObjects.push(lens);

      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: 0xeef6ff,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sp.position.set(xOff, 0.72, 2.45);
      sp.scale.set(3.2, 3.2, 1);
      this.bodyGroup.add(sp);
      this.lightObjects.push(sp);
    }

    // Rear red taillight reflection on wet road
    this.rearRefl = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 5.2),
      new THREE.MeshBasicMaterial({
        map: this.streakTex,
        color: 0xff2222,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.rearRefl.rotation.x = -Math.PI / 2;
    this.rearRefl.position.set(0, 0.035, -4.4);
    this.bodyGroup.add(this.rearRefl);

    const tailGeo = new THREE.BoxGeometry(0.42, 0.09, 0.06);
    for (const xOff of [-0.72, 0.72]) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
      const tail = new THREE.Mesh(tailGeo, mat);
      tail.position.set(xOff, 0.86, -2.38);
      this.bodyGroup.add(tail);
      this.brakeMats.push(mat);

      const rsp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: 0xff2626,
          transparent: true,
          opacity: 0.75,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      rsp.position.set(xOff, 0.86, -2.48);
      rsp.scale.set(2.2, 2.2, 1);
      this.bodyGroup.add(rsp);
      this.brakeSprites.push(rsp);
    }
  }

  toggleLights() {
    this.lightsOn = !this.lightsOn;
    for (const obj of this.lightObjects) obj.visible = this.lightsOn;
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
    if (input.gas) accel = maxAccel;
    else if (input.brake) accel = forwardSpeed > 1.0 ? -brakeForce : -reverseAccel;

    const braking = input.brake || input.handbrake;
    for (const m of this.brakeMats) m.color.setHex(braking ? 0xff5555 : 0xcc1111);
    for (const s of this.brakeSprites) {
      s.material.opacity = braking ? 0.98 : 0.65;
      s.scale.setScalar(braking ? 3.2 : 2.1);
    }
    if (this.rearRefl) this.rearRefl.material.opacity = braking ? 0.48 : 0.24;

    const targetSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, targetSteer * 0.65, dt * 8.5);

    const speedFactor = THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 7.5, 0, 1);
    const turnDir = forwardSpeed >= -0.5 ? 1 : -1;
    this.heading += this.steerAngle * 2.55 * speedFactor * turnDir * dt;

    const newForward = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    const newRight = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));

    this.velocity.addScaledVector(newForward, accel * dt);

    const grip = input.handbrake ? 1.4 : 4.8;
    const latVel = this.velocity.dot(newRight);
    this.velocity.addScaledVector(newRight, -latVel * Math.min(1, grip * dt));

    const drag = input.handbrake ? 1.3 : 0.42;
    this.velocity.multiplyScalar(Math.max(0, 1 - drag * dt));

    if (this.velocity.length() > 41.6) this.velocity.setLength(41.6);

    this.speed = this.velocity.length();
    this.isDrifting = Math.abs(latVel) > 3.6 && this.speed > 5.5;

    this.position.addScaledVector(this.velocity, dt);

    const bound = CITY_HALF - 4;
    if (Math.abs(this.position.x) > bound) {
      this.position.x = Math.sign(this.position.x) * bound;
      this.velocity.x *= -0.35;
    }
    if (Math.abs(this.position.z) > bound) {
      this.position.z = Math.sign(this.position.z) * bound;
      this.velocity.z *= -0.35;
    }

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

    this.pitch = THREE.MathUtils.lerp(this.pitch, -accel * 0.0022, dt * 8);
    this.roll = THREE.MathUtils.lerp(this.roll, -latVel * 0.013, dt * 8);
    this.bodyGroup.rotation.set(this.pitch, 0, this.roll);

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

        if (i >= 2 && this.wheelSpray && (this.isDrifting || this.speed > 8)) {
          this.wheelSpray.emit(
            wp.x,
            0.05,
            wp.z,
            -this.velocity.x * 0.25,
            0.45,
            -this.velocity.z * 0.25
          );
        }
      }
    } else {
      this.prevWheelWorld.fill(null);
    }
  }
}
