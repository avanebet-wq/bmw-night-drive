import * as THREE from 'three';

export const WORLD_SIZE = 280;

export function getTerrainHeight(x, z) {
  // Flat central clearing, gentle rolling hills further out
  const dist = Math.sqrt(x * x + z * z);
  const hillFactor = THREE.MathUtils.smoothstep(dist, 18, 85);
  const h1 = Math.sin(x * 0.035) * Math.cos(z * 0.035) * 2.4;
  const h2 = Math.sin(x * 0.08 + 1.3) * Math.sin(z * 0.07) * 0.7;
  const h3 = Math.cos((x + z) * 0.02) * 1.5;
  return (h1 + h2 + h3) * hillFactor;
}

export function getTerrainNormal(x, z, target = new THREE.Vector3()) {
  const eps = 0.5;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  target.set(hL - hR, 2 * eps, hD - hU).normalize();
  return target;
}

export function createMeadow(scene) {
  const obstacles = [];

  // 1. Terrain Mesh
  const segments = 160;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cGrassDark = new THREE.Color(0x0d2116);
  const cGrassLush = new THREE.Color(0x163320);
  const cDirt = new THREE.Color(0x231e18);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    // Subtle dirt ring path around radius ~38m
    const dist = Math.sqrt(x * x + z * z);
    const pathNoise = Math.sin(Math.atan2(z, x) * 4) * 3.5;
    const pathDist = Math.abs(dist - (38 + pathNoise));
    const dirtMix = 1.0 - THREE.MathUtils.smoothstep(pathDist, 1.5, 5.5);

    const grassNoise = 0.5 + 0.5 * Math.sin(x * 0.15) * Math.cos(z * 0.15);
    tmpColor.copy(cGrassDark).lerp(cGrassLush, grassNoise);
    tmpColor.lerp(cDirt, dirtMix * 0.85);

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.05,
  });

  const terrain = new THREE.Mesh(geo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // 2. Instanced Grass Blades
  const grassCount = 6500;
  const bladeGeo = new THREE.ConeGeometry(0.06, 0.45, 3);
  bladeGeo.translate(0, 0.22, 0);
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x1c3d26,
    roughness: 0.8,
    metalness: 0.05,
  });
  const grassMesh = new THREE.InstancedMesh(bladeGeo, bladeMat, grassCount);
  grassMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < grassCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 4 + Math.random() * 105;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getTerrainHeight(x, z);

    dummy.position.set(x, y, z);
    dummy.rotation.set(
      (Math.random() - 0.5) * 0.25,
      Math.random() * Math.PI * 2,
      (Math.random() - 0.5) * 0.25
    );
    const s = 0.7 + Math.random() * 0.9;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
  }
  scene.add(grassMesh);

  // 3. Pine Trees (perimeter + scenic groves)
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.95 });
  const leavesMat = new THREE.MeshStandardMaterial({ color: 0x0f291a, roughness: 0.85 });
  const cone1Geo = new THREE.ConeGeometry(2.1, 4.2, 7);
  const cone2Geo = new THREE.ConeGeometry(1.6, 3.4, 7);
  const cone3Geo = new THREE.ConeGeometry(1.1, 2.6, 7);

  function addTree(x, z, scale = 1) {
    const y = getTerrainHeight(x, z);
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.scale.setScalar(scale);

    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.6;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    group.add(trunk);

    const c1 = new THREE.Mesh(cone1Geo, leavesMat);
    c1.position.y = 3.8;
    c1.castShadow = true;
    c1.receiveShadow = true;
    group.add(c1);

    const c2 = new THREE.Mesh(cone2Geo, leavesMat);
    c2.position.y = 5.6;
    c2.castShadow = true;
    group.add(c2);

    const c3 = new THREE.Mesh(cone3Geo, leavesMat);
    c3.position.y = 7.1;
    c3.castShadow = true;
    group.add(c3);

    scene.add(group);
    obstacles.push({ x, z, radius: 0.7 * scale });
  }

  for (let i = 0; i < 95; i++) {
    const angle = Math.random() * Math.PI * 2;
    // Keep central 26m clear for driving
    const radius = 26 + Math.random() * 95;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    // Don't block the dirt ring path at ~38m
    if (Math.abs(radius - 38) < 4.5) continue;
    addTree(x, z, 0.85 + Math.random() * 0.7);
  }

  // 4. Rocks
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x333942,
    roughness: 0.9,
    metalness: 0.08,
  });

  for (let i = 0; i < 35; i++) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 20 + Math.random() * 95;
    if (Math.abs(radius - 38) < 4) continue;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getTerrainHeight(x, z);
    const s = 0.6 + Math.random() * 1.4;

    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.position.set(x, y + s * 0.35, z);
    rock.scale.set(s * 1.2, s * 0.75, s);
    rock.rotation.set(Math.random(), Math.random(), Math.random());
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
    obstacles.push({ x, z, radius: s * 0.95 });
  }

  // 5. Warm Night Lanterns along the meadow loop (for atmospheric glare/bloom)
  const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 3.6, 6);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.9 });
  const bulbGeo = new THREE.SphereGeometry(0.22, 12, 12);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });

  const lanternCount = 8;
  for (let i = 0; i < lanternCount; i++) {
    const angle = (i / lanternCount) * Math.PI * 2;
    const r = 44;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const y = getTerrainHeight(x, z);

    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(x, y + 1.8, z);
    post.castShadow = true;
    scene.add(post);

    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(x, y + 3.65, z);
    scene.add(bulb);

    const light = new THREE.PointLight(0xffa94d, 8, 22, 1.6);
    light.position.set(x, y + 3.6, z);
    scene.add(light);

    obstacles.push({ x, z, radius: 0.35 });
  }

  // 6. Fireflies
  const fireflyCount = 180;
  const ffGeo = new THREE.BufferGeometry();
  const ffPos = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i++) {
    const x = (Math.random() - 0.5) * 140;
    const z = (Math.random() - 0.5) * 140;
    const y = getTerrainHeight(x, z) + 0.6 + Math.random() * 3.5;
    ffPos[i * 3] = x;
    ffPos[i * 3 + 1] = y;
    ffPos[i * 3 + 2] = z;
  }
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({
    color: 0xa3e635,
    size: 0.22,
    transparent: true,
    opacity: 0.85,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  scene.add(fireflies);

  function update(time) {
    const arr = ffGeo.attributes.position.array;
    for (let i = 0; i < fireflyCount; i++) {
      arr[i * 3 + 1] += Math.sin(time * 1.5 + i) * 0.004;
    }
    ffGeo.attributes.position.needsUpdate = true;
  }

  return { obstacles, update };
}
