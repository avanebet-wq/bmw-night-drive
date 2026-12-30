import * as THREE from 'three';

function makeSedanProfile(suv = false) {
  const s = new THREE.Shape();
  if (suv) {
    s.moveTo(-2.25, 0.35);
    s.lineTo(2.25, 0.35);
    s.lineTo(2.2, 0.98);
    s.lineTo(1.2, 1.08);
    s.lineTo(0.6, 1.78);
    s.lineTo(-1.8, 1.78);
    s.lineTo(-2.2, 1.08);
    s.closePath();
  } else {
    s.moveTo(-2.2, 0.32);
    s.lineTo(2.2, 0.32);
    s.lineTo(2.15, 0.85);
    s.lineTo(1.05, 0.96);
    s.lineTo(0.45, 1.46);
    s.lineTo(-0.95, 1.46);
    s.lineTo(-1.65, 0.98);
    s.lineTo(-2.18, 0.86);
    s.closePath();
  }
  return s;
}

function createSculptedTrafficCar(type, glowTex, streakTex) {
  const g = new THREE.Group();
  const wheels = [];

  const bodyColors = {
    sedan: 0x1e2b3d,
    suv: 0x1f2228,
    taxi: 0xe5ad1c,
    bus: 0x2d3e54,
  };

  // Glossy PBR car paint with clearcoat!
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: bodyColors[type] || 0x1e2b3d,
    roughness: 0.22,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.8,
  });

  // Reflective dark glass!
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a121f,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
    envMapIntensity: 2.2,
  });

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.28, metalness: 0.85 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6dc });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });

  function addWheel(x, y, z, r = 0.34, w = 0.24) {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 12), tireMat);
    tire.rotation.z = Math.PI / 2;
    wg.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.02, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(rim);
    g.add(wg);
    wheels.push(wg);
  }

  function addSprite(x, y, z, color, scale, opacity = 0.72) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sp.position.set(x, y, z);
    sp.scale.set(scale, scale, 1);
    g.add(sp);
  }

  if (type === 'bus') {
    const lower = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.32, 10.6), paintMat);
    lower.position.y = 1.04;
    g.add(lower);

    // Warmly illuminated passenger windows
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffd178 });
    for (let z = -3.8; z <= 3.8; z += 1.9) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.05, 1.55), winMat);
      w.position.set(0, 2.25, z);
      g.add(w);
    }
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(2.58, 0.34, 10.6),
      new THREE.MeshStandardMaterial({ color: 0xaab6c8, roughness: 0.85 })
    );
    roof.position.y = 3.05;
    g.add(roof);

    for (const xOff of [-1.22, 1.22]) {
      addWheel(xOff, 0.48, 3.2, 0.48, 0.3);
      addWheel(xOff, 0.48, -3.2, 0.48, 0.3);
    }
    for (const xOff of [-0.95, 0.95]) {
      addSprite(xOff, 0.9, 5.4, 0xfff0cc, 3.2, 0.78);
      addSprite(xOff, 0.9, -5.4, 0xff2222, 2.6, 0.72);
    }
    // Warm wet road reflection under bus
    const refl = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 12.0),
      new THREE.MeshBasicMaterial({
        map: streakTex,
        color: 0xffcc70,
        transparent: true,
        opacity: 0.25,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    refl.rotation.x = -Math.PI / 2;
    refl.position.set(0, 0.025, 0);
    g.add(refl);
  } else {
    const isSuv = type === 'suv';
    const w = isSuv ? 1.88 : 1.76;

    // Extruded sculpted body along X then rotated so front faces +Z
    const geo = new THREE.ExtrudeGeometry(makeSedanProfile(isSuv), {
      depth: w,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    geo.translate(0, 0, -w / 2);
    geo.rotateY(Math.PI / 2);
    const body = new THREE.Mesh(geo, paintMat);
    g.add(body);

    // Side glass strip & windshield/rear glass
    const glassBox = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.06, isSuv ? 0.56 : 0.4, isSuv ? 2.65 : 1.95),
      glassMat
    );
    glassBox.position.set(0, isSuv ? 1.42 : 1.22, isSuv ? -0.35 : -0.15);
    g.add(glassBox);

    // Taxi glowing roof sign
    if (type === 'taxi') {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.2, 0.24),
        new THREE.MeshBasicMaterial({ color: 0xffd500 })
      );
      sign.position.set(0, 1.62, -0.1);
      g.add(sign);
      addSprite(0, 1.66, -0.1, 0xffd500, 1.8, 0.65);
    }

    // 4 rotating wheels
    const zW = isSuv ? 1.45 : 1.38;
    const xW = w / 2 + 0.05;
    addWheel(-xW, 0.34, zW);
    addWheel(xW, 0.34, zW);
    addWheel(-xW, 0.34, -zW);
    addWheel(xW, 0.34, -zW);

    // Headlights & taillights + glare sprites
    for (const xOff of [-w * 0.36, w * 0.36]) {
      const hm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), headMat);
      hm.position.set(xOff, 0.72, 2.22);
      g.add(hm);
      addSprite(xOff, 0.72, 2.38, 0xfff0cc, 2.6, 0.75);

      const tm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.08), tailMat);
      tm.position.set(xOff, 0.74, -2.22);
      g.add(tm);
      addSprite(xOff, 0.74, -2.36, 0xff2222, 2.2, 0.68);
    }

    // Headlight wet-road reflection streak
    const hRefl = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 7.5),
      new THREE.MeshBasicMaterial({
        map: streakTex,
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    hRefl.rotation.x = -Math.PI / 2;
    hRefl.position.set(0, 0.025, 5.2);
    g.add(hRefl);
  }

  return { group: g, wheels };
}

export class TrafficSystem {
  constructor(scene, glowTex, streakTex) {
    this.vehicles = [];

    const specs = [
      { type: 'taxi', axis: 'z', lane: -3.5, pos: -32, speed: -9.5 },
      { type: 'sedan', axis: 'z', lane: 3.5, pos: 28, speed: 10.5 },
      { type: 'suv', axis: 'z', lane: -3.5, pos: 68, speed: -8.5 },
      { type: 'sedan', axis: 'z', lane: 3.5, pos: -82, speed: 11.0 },
      { type: 'bus', axis: 'x', lane: 43.2, pos: -45, speed: 7.2 },
      { type: 'sedan', axis: 'x', lane: 36.8, pos: 42, speed: -9.0 },
      { type: 'taxi', axis: 'x', lane: -36.8, pos: 25, speed: -8.5 },
      { type: 'suv', axis: 'x', lane: -43.2, pos: -35, speed: 8.0 },
    ];

    for (const s of specs) {
      const { group, wheels } = createSculptedTrafficCar(s.type, glowTex, streakTex);
      if (s.axis === 'z') {
        group.position.set(s.lane, 0, s.pos);
        group.rotation.y = s.speed >= 0 ? 0 : Math.PI;
      } else {
        group.position.set(s.pos, 0, s.lane);
        group.rotation.y = s.speed >= 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      scene.add(group);
      this.vehicles.push({ ...s, mesh: group, wheels });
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

      const spin = (Math.abs(v.speed) / 0.35) * dt;
      for (const w of v.wheels) w.rotation.x += spin;

      const dx = playerPos.x - v.mesh.position.x;
      const dz = playerPos.z - v.mesh.position.z;
      const minR = v.type === 'bus' ? 4.2 : 2.5;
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

/**
 * Crisp falling night rain streaks + gentle drifting snow particles (very fast LineSegments!)
 */
export class RainAndSnowSystem {
  constructor(scene, rainCount = 650, snowCount = 500) {
    this.rainCount = rainCount;
    this.snowCount = snowCount;

    // Rain streaks
    const rGeo = new THREE.BufferGeometry();
    this.rPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const x = (Math.random() - 0.5) * 68;
      const y = Math.random() * 24;
      const z = (Math.random() - 0.5) * 68;
      this.rPos[i * 6 + 0] = x;
      this.rPos[i * 6 + 1] = y;
      this.rPos[i * 6 + 2] = z;
      this.rPos[i * 6 + 3] = x + 0.08;
      this.rPos[i * 6 + 4] = y - 0.95;
      this.rPos[i * 6 + 5] = z;
    }
    rGeo.setAttribute('position', new THREE.BufferAttribute(this.rPos, 3));
    this.rainLines = new THREE.LineSegments(
      rGeo,
      new THREE.LineBasicMaterial({ color: 0xbdd6f5, transparent: true, opacity: 0.38, depthWrite: false })
    );
    this.rainLines.frustumCulled = false;
    scene.add(this.rainLines);
    this.rGeo = rGeo;

    // Drifting snow flecks
    const sGeo = new THREE.BufferGeometry();
    this.sPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      this.sPos[i * 3 + 0] = (Math.random() - 0.5) * 76;
      this.sPos[i * 3 + 1] = Math.random() * 24;
      this.sPos[i * 3 + 2] = (Math.random() - 0.5) * 76;
    }
    sGeo.setAttribute('position', new THREE.BufferAttribute(this.sPos, 3));
    this.snowPts = new THREE.Points(
      sGeo,
      new THREE.PointsMaterial({ color: 0xe6effa, size: 0.14, transparent: true, opacity: 0.65, depthWrite: false })
    );
    this.snowPts.frustumCulled = false;
    scene.add(this.snowPts);
    this.sGeo = sGeo;
  }

  update(dt, center) {
    const r = this.rPos;
    const fallSpeed = 24 * dt;
    for (let i = 0; i < this.rainCount; i++) {
      const b = i * 6;
      r[b + 1] -= fallSpeed;
      r[b + 4] -= fallSpeed;
      if (r[b + 1] < 0) {
        const x = center.x + (Math.random() - 0.5) * 68;
        const y = 20 + Math.random() * 6;
        const z = center.z + (Math.random() - 0.5) * 68;
        r[b + 0] = x;
        r[b + 1] = y;
        r[b + 2] = z;
        r[b + 3] = x + 0.08;
        r[b + 4] = y - 0.95;
        r[b + 5] = z;
      }
    }
    this.rGeo.attributes.position.needsUpdate = true;

    const s = this.sPos;
    for (let i = 0; i < this.snowCount; i++) {
      const b = i * 3;
      s[b + 1] -= (2.8 + (i % 4) * 0.4) * dt;
      s[b + 0] += Math.sin(s[b + 1] * 0.6 + i) * 0.5 * dt;
      if (s[b + 1] < 0) {
        s[b + 0] = center.x + (Math.random() - 0.5) * 76;
        s[b + 1] = 20 + Math.random() * 5;
        s[b + 2] = center.z + (Math.random() - 0.5) * 76;
      }
    }
    this.sGeo.attributes.position.needsUpdate = true;
  }
}

export class WheelSpray {
  constructor(scene, count = 200) {
    this.count = count;
    this.idx = 0;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xd8e4f2,
      size: 0.48,
      transparent: true,
      opacity: 0.44,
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
    this.pos[i * 3 + 1] = y + 0.1;
    this.pos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.25;
    this.vel[i * 3] = vx + (Math.random() - 0.5) * 1.6;
    this.vel[i * 3 + 1] = vy + 0.9 + Math.random() * 1.4;
    this.vel[i * 3 + 2] = vz + (Math.random() - 0.5) * 1.6;
    this.life[i] = 1.0;
    this.idx = (this.idx + 1) % this.count;
  }

  update(dt) {
    for (let i = 0; i < this.count; i++) {
      if (this.life[i] > 0) {
        this.life[i] -= dt * 1.9;
        this.pos[i * 3] += this.vel[i * 3] * dt;
        this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
        this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
        this.vel[i * 3 + 1] -= 3.6 * dt;
      } else {
        this.pos[i * 3 + 1] = -20;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}
