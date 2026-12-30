import * as THREE from 'three';

function createTrafficCar(type = 'sedan') {
  const g = new THREE.Group();

  const bodyColors = {
    sedan: 0x1e2430,
    suv: 0x262626,
    taxi: 0xdca520,
    bus: 0x2e3b4e,
  };
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColors[type] || 0x1e2430,
    roughness: 0.35,
    metalness: 0.45,
  });
  const glassMat = new THREE.MeshBasicMaterial({
    color: type === 'bus' ? 0xffd27a : 0x111827,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff3cc });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });

  if (type === 'bus') {
    // Illuminated night city bus/tram
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.35, 10.6), bodyMat);
    lower.position.y = 1.05;
    g.add(lower);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.35, 10.2), glassMat);
    upper.position.y = 2.3;
    g.add(upper);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.32, 10.6), new THREE.MeshStandardMaterial({ color: 0x8b99ab, roughness: 0.85 }));
    roof.position.y = 3.1;
    g.add(roof);

    // Front headlights
    for (const xOff of [-0.95, 0.95]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.12), headMat);
      h.position.set(xOff, 0.9, 5.32);
      g.add(h);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.12), tailMat);
      t.position.set(xOff, 0.9, -5.32);
      g.add(t);
    }

    // Subtle warm bus interior glow
    const busLight = new THREE.PointLight(0xffcf70, 8, 16, 1.6);
    busLight.position.set(0, 2.2, 0);
    g.add(busLight);
  } else {
    const isSuv = type === 'suv';
    const w = isSuv ? 2.0 : 1.85;
    const l = isSuv ? 4.6 : 4.35;
    const h = isSuv ? 0.88 : 0.72;

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), bodyMat);
    base.position.y = 0.65;
    g.add(base);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, isSuv ? 0.72 : 0.56, l * 0.52), bodyMat);
    cabin.position.set(0, isSuv ? 1.38 : 1.2, -0.2);
    g.add(cabin);

    if (type === 'taxi') {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.2, 0.24), new THREE.MeshBasicMaterial({ color: 0xffd000 }));
      sign.position.set(0, 1.58, -0.15);
      g.add(sign);
    }

    for (const xOff of [-w * 0.36, w * 0.36]) {
      const hMesh = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.16, 0.08), headMat);
      hMesh.position.set(xOff, 0.72, l / 2 + 0.02);
      g.add(hMesh);
      const tMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), tailMat);
      tMesh.position.set(xOff, 0.75, -l / 2 - 0.02);
      g.add(tMesh);
    }
  }

  return g;
}

export class TrafficSystem {
  constructor(scene) {
    this.scene = scene;
    this.vehicles = [];

    const specs = [
      // Main Avenue (Northbound x=3.5, Southbound x=-3.5)
      { type: 'taxi', axis: 'z', lane: -3.5, pos: -32, speed: -9.5 },
      { type: 'sedan', axis: 'z', lane: 3.5, pos: 28, speed: 10.5 },
      { type: 'suv', axis: 'z', lane: -3.5, pos: 68, speed: -8.5 },
      { type: 'sedan', axis: 'z', lane: 3.5, pos: -82, speed: 11.0 },
      // Cross street z=40 (Illuminated night bus!)
      { type: 'bus', axis: 'x', lane: 43.2, pos: -45, speed: 7.2 },
      { type: 'sedan', axis: 'x', lane: 36.8, pos: 42, speed: -9.0 },
      // Cross street z=-40
      { type: 'taxi', axis: 'x', lane: -36.8, pos: 25, speed: -8.5 },
      { type: 'suv', axis: 'x', lane: -43.2, pos: -35, speed: 8.0 },
    ];

    for (const s of specs) {
      const mesh = createTrafficCar(s.type);
      if (s.axis === 'z') {
        mesh.position.set(s.lane, 0, s.pos);
        mesh.rotation.y = s.speed >= 0 ? 0 : Math.PI;
      } else {
        mesh.position.set(s.pos, 0, s.lane);
        mesh.rotation.y = s.speed >= 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      scene.add(mesh);
      this.vehicles.push({ ...s, mesh });
    }
  }

  update(dt, playerPos, playerVel) {
    const bound = 145;
    for (const v of this.vehicles) {
      v.pos += v.speed * dt;
      if (v.pos > bound) v.pos = -bound;
      if (v.pos < -bound) v.pos = bound;

      if (v.axis === 'z') {
        v.mesh.position.set(v.lane, 0, v.pos);
      } else {
        v.mesh.position.set(v.pos, 0, v.lane);
      }

      // Simple soft collision bump against player
      const dx = playerPos.x - v.mesh.position.x;
      const dz = playerPos.z - v.mesh.position.z;
      const minR = v.type === 'bus' ? 4.2 : 2.6;
      const dSq = dx * dx + dz * dz;
      if (dSq < minR * minR && dSq > 0.01) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        playerPos.x = v.mesh.position.x + nx * minR;
        playerPos.z = v.mesh.position.z + nz * minR;
        playerVel.multiplyScalar(0.55);
      }
    }
  }
}

export class SnowSystem {
  constructor(scene, count = 1100) {
    this.count = count;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 90;
      pos[i * 3 + 1] = Math.random() * 28;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xdce8f8,
      size: 0.16,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
  }

  update(dt, center) {
    const arr = this.geo.attributes.position.array;
    for (let i = 0; i < this.count; i++) {
      const idx = i * 3;
      arr[idx + 1] -= (3.2 + (i % 5) * 0.45) * dt;
      arr[idx] += Math.sin(arr[idx + 1] * 0.6 + i) * 0.6 * dt;

      if (arr[idx + 1] < 0) {
        arr[idx] = center.x + (Math.random() - 0.5) * 90;
        arr[idx + 1] = 24 + Math.random() * 6;
        arr[idx + 2] = center.z + (Math.random() - 0.5) * 90;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

export class WheelSpray {
  constructor(scene, count = 180) {
    this.count = count;
    this.idx = 0;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.45,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
  }

  emit(x, y, z, vx, vy, vz) {
    const i = this.idx;
    this.pos[i * 3] = x + (Math.random() - 0.5) * 0.25;
    this.pos[i * 3 + 1] = y + 0.12;
    this.pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.25;
    this.vel[i * 3] = vx + (Math.random() - 0.5) * 1.4;
    this.vel[i * 3 + 1] = vy + 0.8 + Math.random() * 1.2;
    this.vel[i * 3 + 2] = vz + (Math.random() - 0.5) * 1.4;
    this.life[i] = 1.0;
    this.idx = (this.idx + 1) % this.count;
  }

  update(dt) {
    for (let i = 0; i < this.count; i++) {
      if (this.life[i] > 0) {
        this.life[i] -= dt * 1.8;
        this.pos[i * 3] += this.vel[i * 3] * dt;
        this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
        this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
        this.vel[i * 3 + 1] -= 3.5 * dt;
      } else {
        this.pos[i * 3 + 1] = -20;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}
