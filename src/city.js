import * as THREE from 'three';
import {
  createWetRoadTextures,
  createBuildingFacadeTexture,
  createSignTexture,
  createCrosswalkTexture,
  createGarageDoorTexture,
  createRoadSignBoardTexture,
  createPedestrianSignTexture,
} from './textures.js';

export const CITY_HALF = 175;
export const ROAD_WIDTH = 14;
export const SIDEWALK_WIDTH = 5;

export function getTerrainHeight() {
  return 0;
}

export function getTerrainNormal(x, z, target = new THREE.Vector3()) {
  return target.set(0, 1, 0);
}

// Navigation landmarks for top-left HUD
const LANDMARKS = [
  { name: 'вокзала', x: 0, z: 160 },
  { name: 'Северной', x: 0, z: -120 },
  { name: 'проспекта', x: 90, z: 0 },
];

export function getStreetInfo(x, z) {
  let street = 'Северная';
  if (Math.abs(x + 28) < 18 && z > -20 && z < 45) {
    street = 'Вокзальный район';
  } else if (Math.abs(z - 40) < 14) {
    street = 'Мостовая';
  } else if (Math.abs(z + 40) < 14) {
    street = 'Купеческая';
  } else if (Math.abs(x) < 16) {
    street = z < 0 ? 'Садовая' : 'Северная';
  } else if (Math.abs(x - 65) < 16) {
    street = 'Старый город';
  }

  let best = LANDMARKS[0];
  let bestDist = Infinity;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < bestDist && d > 10) {
      bestDist = d;
      best = lm;
    }
  }
  const distM = Math.max(12, Math.round(bestDist * 5.2));
  return `${street} · ${distM} м до ${best.name}`;
}

export function createWinterCity(scene) {
  const obstacles = [];
  const trafficLightGroups = [];

  // 1. Base snow ground
  const snowGroundMat = new THREE.MeshStandardMaterial({
    color: 0x9aa8bc,
    roughness: 0.92,
    metalness: 0.04,
  });
  const baseGround = new THREE.Mesh(
    new THREE.PlaneGeometry(CITY_HALF * 2.4, CITY_HALF * 2.4),
    snowGroundMat
  );
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.position.y = -0.05;
  baseGround.receiveShadow = true;
  scene.add(baseGround);

  // 2. Wet Reflective Roads
  const roadTex = createWetRoadTextures();
  const roadMatNS = new THREE.MeshStandardMaterial({
    map: roadTex.map.clone(),
    roughnessMap: roadTex.roughnessMap.clone(),
    roughness: 0.28,
    metalness: 0.42,
    envMapIntensity: 1.6,
  });
  roadMatNS.map.needsUpdate = true;
  roadMatNS.roughnessMap.needsUpdate = true;
  roadMatNS.map.repeat.set(1, 22);
  roadMatNS.roughnessMap.repeat.set(1, 22);

  const roadMatEW = new THREE.MeshStandardMaterial({
    map: roadTex.map.clone(),
    roughnessMap: roadTex.roughnessMap.clone(),
    roughness: 0.28,
    metalness: 0.42,
    envMapIntensity: 1.6,
  });
  roadMatEW.map.needsUpdate = true;
  roadMatEW.roughnessMap.needsUpdate = true;
  roadMatEW.map.repeat.set(1, 18);
  roadMatEW.roughnessMap.repeat.set(1, 18);

  function addRoadStrip(x, z, length, width, horizontal = false) {
    const mat = horizontal ? roadMatEW : roadMatNS;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
    mesh.rotation.x = -Math.PI / 2;
    if (horizontal) mesh.rotation.z = Math.PI / 2;
    mesh.position.set(x, 0.01, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // Main N-S avenues
  addRoadStrip(0, 0, CITY_HALF * 2.1, ROAD_WIDTH, false);
  addRoadStrip(68, 0, CITY_HALF * 2.1, ROAD_WIDTH - 2, false);
  addRoadStrip(-68, 0, CITY_HALF * 2.1, ROAD_WIDTH - 2, false);

  // Cross E-W streets
  addRoadStrip(0, 40, CITY_HALF * 2.0, ROAD_WIDTH - 2, true);
  addRoadStrip(0, -40, CITY_HALF * 2.0, ROAD_WIDTH - 2, true);
  addRoadStrip(0, 120, CITY_HALF * 2.0, ROAD_WIDTH - 2, true);
  addRoadStrip(0, -120, CITY_HALF * 2.0, ROAD_WIDTH - 2, true);

  // 3. Crosswalk zebra stripes
  const cwTex = createCrosswalkTexture();
  const cwMat = new THREE.MeshStandardMaterial({
    map: cwTex,
    transparent: true,
    roughness: 0.35,
    metalness: 0.2,
    depthWrite: false,
  });

  function addIntersectionCrosswalks(ix, iz) {
    const offset = 8.2;
    const dirs = [
      { x: ix, z: iz + offset, rot: 0 },
      { x: ix, z: iz - offset, rot: 0 },
      { x: ix + offset, z: iz, rot: Math.PI / 2 },
      { x: ix - offset, z: iz, rot: Math.PI / 2 },
    ];
    for (const d of dirs) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH - 1.2, 3.4), cwMat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = d.rot;
      m.position.set(d.x, 0.025, d.z);
      m.receiveShadow = true;
      scene.add(m);
    }
  }

  for (const ix of [-68, 0, 68]) {
    for (const iz of [-40, 40]) {
      addIntersectionCrosswalks(ix, iz);
    }
  }
  addIntersectionCrosswalks(0, 120);
  addIntersectionCrosswalks(0, -120);

  // 4. Multi-story buildings with warm glowing shops
  const facadeMats = [0, 1, 2].map((v) => {
    const ft = createBuildingFacadeTexture(v);
    return new THREE.MeshStandardMaterial({
      map: ft.map,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: ft.emissiveMap,
      emissiveIntensity: 0.72,
      roughness: 0.85,
      metalness: 0.05,
    });
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xaab6c8, roughness: 0.92 });
  const signKnigiTex = createSignTexture('КНИГИ', {
    bg: '#4b1614',
    border: '#ffbf66',
    fg: '#ffe8b8',
    font: 'bold 74px sans-serif',
  });
  const signKnigiMat = new THREE.MeshBasicMaterial({ map: signKnigiTex });

  const signCafeTex = createSignTexture('КАФЕ', {
    bg: '#1c2b3a',
    border: '#7dd3fc',
    fg: '#e0f2fe',
    font: 'bold 74px sans-serif',
  });
  const signCafeMat = new THREE.MeshBasicMaterial({ map: signCafeTex });

  function addBuilding(x, z, w, d, h, variant = 0, shopSign = null) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const mat = facadeMats[variant % facadeMats.length];
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.7, d + 0.6), roofMat);
    roof.position.y = h + 0.35;
    group.add(roof);

    if (shopSign === 'knigi') {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.5, 0.35), signKnigiMat);
      sign.position.set(0, 4.3, x < 0 ? d / 2 + 0.2 : -d / 2 - 0.2);
      if (x < 0) {
        sign.rotation.y = Math.PI / 2;
        sign.position.set(w / 2 + 0.22, 4.3, 0);
      } else {
        sign.rotation.y = -Math.PI / 2;
        sign.position.set(-w / 2 - 0.22, 4.3, 0);
      }
      group.add(sign);
    } else if (shopSign === 'cafe') {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.35, 0.35), signCafeMat);
      if (x < 0) {
        sign.rotation.y = Math.PI / 2;
        sign.position.set(w / 2 + 0.22, 4.3, 0);
      } else {
        sign.rotation.y = -Math.PI / 2;
        sign.position.set(-w / 2 - 0.22, 4.3, 0);
      }
      group.add(sign);
    }

    scene.add(group);
    obstacles.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
  }

  // Main Avenue Buildings (iconic "КНИГИ" on the left near start!)
  addBuilding(-24, -14, 18, 28, 17, 0, 'knigi');
  addBuilding(-24, -68, 18, 28, 20, 1, 'cafe');
  addBuilding(-24, -98, 18, 22, 16, 2);
  addBuilding(-24, 68, 18, 28, 18, 2, 'knigi');
  addBuilding(-24, 98, 18, 22, 22, 0);

  addBuilding(24, -14, 18, 28, 19, 1, 'cafe');
  addBuilding(24, -68, 18, 28, 16, 0);
  addBuilding(24, -98, 18, 22, 22, 1);
  addBuilding(24, 14, 18, 26, 17, 2);
  addBuilding(24, 68, 18, 28, 20, 1, 'knigi');
  addBuilding(24, 98, 18, 22, 16, 2);

  // Outer block buildings
  for (const bx of [-48, 48, -94, 94]) {
    for (const bz of [-80, -14, 16, 80]) {
      if (bx === -48 && bz === 16) continue; // Keep space for ГСК МОТОР courtyard
      addBuilding(bx, bz, 18, 24, 15 + ((Math.abs(bx + bz) % 4) * 3), (Math.abs(bx + bz)) % 3);
    }
  }

  // 5. Iconic "ГСК МОТОР" Garage Cooperative Courtyard (left of main avenue, z ~ 14)
  const gskGroup = new THREE.Group();
  gskGroup.position.set(-22, 0, 14);

  const gskPillarMat = new THREE.MeshStandardMaterial({ color: 0x26384d, roughness: 0.7, metalness: 0.4 });
  const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.45), gskPillarMat);
  leftPillar.position.set(0, 2.6, -5.8);
  leftPillar.castShadow = true;
  gskGroup.add(leftPillar);

  const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.45), gskPillarMat);
  rightPillar.position.set(0, 2.6, 5.8);
  rightPillar.castShadow = true;
  gskGroup.add(rightPillar);

  const gskSignTex = createSignTexture('ГСК МОТОР', {
    w: 512,
    h: 128,
    bg: '#1c3a5e',
    border: '#cbd5e1',
    fg: '#e2e8f0',
    font: 'bold 68px sans-serif',
  });
  const gskSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 1.9, 10.6),
    new THREE.MeshBasicMaterial({ map: gskSignTex })
  );
  gskSign.position.set(0, 4.9, 0);
  gskGroup.add(gskSign);

  // Red kiosk booth + red-white barrier
  const kiosk = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 2.2, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x992820, roughness: 0.7 })
  );
  kiosk.position.set(0.6, 1.1, 5.0);
  gskGroup.add(kiosk);

  const barrier = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.14, 5.2),
    new THREE.MeshBasicMaterial({ color: 0xdc2626 })
  );
  barrier.position.set(0.4, 3.6, 2.5);
  barrier.rotation.x = 0.75; // raised open so car can drive in!
  gskGroup.add(barrier);

  // Garages 16, 17, 18 inside courtyard
  const garageNums = ['16', '17', '18'];
  for (let i = 0; i < 3; i++) {
    const gTex = createGarageDoorTexture(garageNums[i]);
    const gBox = new THREE.Mesh(
      new THREE.BoxGeometry(6.5, 3.4, 4.2),
      [
        new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.85 }),
        new THREE.MeshStandardMaterial({ color: 0x38322e, roughness: 0.9 }),
        roofMat,
        new THREE.MeshStandardMaterial({ color: 0x222222 }),
        new THREE.MeshStandardMaterial({ color: 0x38322e, roughness: 0.9 }),
        new THREE.MeshStandardMaterial({ color: 0x38322e, roughness: 0.9 }),
      ]
    );
    gBox.position.set(-14, 1.7, -4.6 + i * 4.6);
    gBox.castShadow = true;
    gBox.receiveShadow = true;
    gskGroup.add(gBox);
  }
  scene.add(gskGroup);
  obstacles.push({ minX: -39.5, maxX: -32.5, minZ: 7.2, maxZ: 20.8 });

  // 6. Streetlights with Festive Golden Star Decorations + Garlands
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.6, metalness: 0.6 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff0cc });
  const starGoldMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });
  const garlandMat = new THREE.MeshBasicMaterial({ color: 0xffd073 });

  function createStarMesh() {
    const shape = new THREE.Shape();
    const outer = 0.72;
    const inner = 0.34;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: false });
    return new THREE.Mesh(geo, starGoldMat);
  }

  let lightCount = 0;
  for (let z = -140; z <= 140; z += 22) {
    if (Math.abs(z - 40) < 9 || Math.abs(z + 40) < 9 || Math.abs(z - 120) < 9 || Math.abs(z + 120) < 9) {
      continue;
    }
    for (const side of [-1, 1]) {
      const lx = side * (ROAD_WIDTH / 2 + 1.4);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 8.2, 6), poleMat);
      pole.position.set(lx, 4.1, z);
      scene.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.12), poleMat);
      arm.position.set(lx - side * 0.9, 8.1, z);
      scene.add(arm);

      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.35), lampBulbMat);
      bulb.position.set(lx - side * 1.65, 7.95, z);
      scene.add(bulb);

      // Golden festive star motif mounted on pole
      const star = createStarMesh();
      star.position.set(lx - side * 0.55, 6.2, z);
      scene.add(star);

      // Limit dynamic point lights for smooth high FPS on mobile
      if (lightCount < 10 && Math.abs(z) <= 68) {
        const pl = new THREE.PointLight(0xffcf86, 16, 36, 1.5);
        pl.position.set(lx - side * 1.6, 7.2, z);
        scene.add(pl);
        lightCount++;
      }
    }

    // Overhead glowing golden light garland spanning the main avenue!
    if (Math.abs(z) <= 110 && z % 44 === 0) {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-(ROAD_WIDTH / 2 + 1.4), 7.6, z),
        new THREE.Vector3(0, 6.4, z),
        new THREE.Vector3(ROAD_WIDTH / 2 + 1.4, 7.6, z)
      );
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.08, 6, false), garlandMat);
      scene.add(tube);
    }
  }

  // 7. Overhead Road Sign Gantry: ↑ ЦЕНТР / ТЕАТР →
  const gantryZ = -26;
  const gantryP1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 8.4, 8), poleMat);
  gantryP1.position.set(-8.6, 4.2, gantryZ);
  scene.add(gantryP1);
  const gantryP2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 8.4, 8), poleMat);
  gantryP2.position.set(8.6, 4.2, gantryZ);
  scene.add(gantryP2);
  const gantryBeam = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.28, 0.28), poleMat);
  gantryBeam.position.set(0, 7.6, gantryZ);
  scene.add(gantryBeam);

  const roadBoard = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 3.2, 0.22),
    new THREE.MeshBasicMaterial({ map: createRoadSignBoardTexture() })
  );
  roadBoard.position.set(2.2, 7.6, gantryZ + 0.16);
  scene.add(roadBoard);

  // 8. Traffic Lights + Pedestrian Crossing Signs + Street Sign "МОСТОВАЯ"
  const pedSignMat = new THREE.MeshBasicMaterial({ map: createPedestrianSignTexture() });
  const mostovayaMat = new THREE.MeshBasicMaterial({
    map: createSignTexture('МОСТОВАЯ', {
      bg: '#1e3a8a',
      border: '#e2e8f0',
      fg: '#ffffff',
      font: 'bold 54px sans-serif',
    }),
  });

  function addTrafficLight(x, z, rotY = 0, addStreetSign = false) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.8, 6), poleMat);
    p.position.y = 2.4;
    g.add(p);

    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.08), pedSignMat);
    sign.position.set(0, 3.1, 0.1);
    g.add(sign);

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 1.15, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 })
    );
    box.position.set(0, 4.25, 0.14);
    g.add(box);

    const red = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    red.position.set(0, 4.6, 0.28);
    g.add(red);

    const green = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    green.position.set(0, 3.9, 0.28);
    g.add(green);

    if (addStreetSign) {
      const ss = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 0.08), mostovayaMat);
      ss.position.set(0, 5.05, 0.08);
      g.add(ss);
    }

    scene.add(g);
    trafficLightGroups.push({ red, green, phase: (x + z) % 2 === 0 ? 0 : 1 });
  }

  addTrafficLight(-8.5, 31.5, 0, true);
  addTrafficLight(8.5, 31.5, 0, false);
  addTrafficLight(-8.5, -31.5, 0, false);
  addTrafficLight(8.5, -31.5, 0, false);

  // 9. Snow-dusted Winter Pine Trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2b1e16, roughness: 0.95 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x1c3526, roughness: 0.88 });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xbcc8d8, roughness: 0.9 });

  function addWinterPine(x, z, scale = 1) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6), trunkMat);
    trunk.position.y = 1.1;
    g.add(trunk);

    const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.6, 7), pineMat);
    c1.position.y = 3.2;
    g.add(c1);
    const s1 = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.4, 7), snowCapMat);
    s1.position.y = 4.3;
    g.add(s1);

    const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.8, 7), pineMat);
    c2.position.y = 5.0;
    g.add(c2);
    const s2 = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.1, 7), snowCapMat);
    s2.position.y = 5.9;
    g.add(s2);

    scene.add(g);
  }

  for (const [tx, tz, sc] of [
    [-12, 26, 1.0], [12, 28, 1.1], [12, -52, 0.95], [-12, -52, 1.05],
    [12, 54, 1.0], [-12, 54, 1.15], [38, 22, 1.2], [38, -22, 1.1],
    [-38, -22, 1.0], [38, 60, 1.1], [38, -60, 1.2],
  ]) {
    addWinterPine(tx, tz, sc);
  }

  // 10. Illuminated Sidewalk Lightbox Billboards
  const adMat = new THREE.MeshBasicMaterial({
    map: createSignTexture('ЗИМА 2026', {
      w: 256,
      h: 384,
      bg: '#0f2f24',
      border: '#34d399',
      fg: '#d1fae5',
      font: 'bold 42px sans-serif',
    }),
  });
  for (const [ax, az] of [[9.8, -12], [-9.8, -56], [9.8, 62]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.4, 0.2), poleMat);
    post.position.set(ax, 0.7, az);
    scene.add(post);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.5, 1.6), adMat);
    panel.position.set(ax, 2.6, az);
    scene.add(panel);
  }

  function update(time) {
    const phase = Math.floor(time / 6) % 2;
    for (const tl of trafficLightGroups) {
      const isGreen = (tl.phase + phase) % 2 === 0;
      tl.green.material.color.setHex(isGreen ? 0x22ff66 : 0x0b2a14);
      tl.red.material.color.setHex(isGreen ? 0x2a0d0d : 0xff2b2b);
    }
  }

  return { obstacles, update };
}
