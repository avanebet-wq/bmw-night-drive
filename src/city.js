import * as THREE from 'three';
import {
  createWetRoadTextures,
  createBuildingFacadeTexture,
  createSignTexture,
  createCrosswalkTexture,
  createGarageDoorTexture,
  createRoadSignBoardTexture,
  createPedestrianSignTexture,
  createGlowTexture,
  createReflectionStreakTexture,
} from './textures.js';

export const CITY_HALF = 175;
export const ROAD_WIDTH = 14;

export function getTerrainHeight() {
  return 0;
}

export function getTerrainNormal(x, z, target = new THREE.Vector3()) {
  return target.set(0, 1, 0);
}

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
  return `${street} · ${Math.max(12, Math.round(bestDist * 5.2))} м до ${best.name}`;
}

export function createWinterCity(scene) {
  const obstacles = [];
  const trafficLightGroups = [];

  const glowTex = createGlowTexture();
  const streakTex = createReflectionStreakTexture();

  function addGlowSprite(parent, x, y, z, color, scale) {
    const mat = new THREE.SpriteMaterial({
      map: glowTex,
      color,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(x, y, z);
    sp.scale.set(scale, scale, 1);
    parent.add(sp);
    return sp;
  }

  // 1. Base snow ground + raised concrete curbs
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0x9aa8bd,
    roughness: 0.9,
    metalness: 0.04,
  });
  const baseGround = new THREE.Mesh(
    new THREE.PlaneGeometry(CITY_HALF * 2.4, CITY_HALF * 2.4),
    snowMat
  );
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.position.y = -0.04;
  baseGround.receiveShadow = true;
  scene.add(baseGround);

  // 2. High-detail PBR Wet Reflective Asphalt Roads with Mirror Puddles
  const roadTex = createWetRoadTextures();
  const roadMatNS = new THREE.MeshStandardMaterial({
    map: roadTex.map.clone(),
    roughnessMap: roadTex.roughnessMap.clone(),
    bumpMap: roadTex.bumpMap.clone(),
    bumpScale: 0.08,
    roughness: 0.32,
    metalness: 0.55,
    envMapIntensity: 1.85,
  });
  roadMatNS.map.needsUpdate = true;
  roadMatNS.roughnessMap.needsUpdate = true;
  roadMatNS.bumpMap.needsUpdate = true;
  roadMatNS.map.repeat.set(1, 22);
  roadMatNS.roughnessMap.repeat.set(1, 22);
  roadMatNS.bumpMap.repeat.set(1, 22);

  const roadMatEW = new THREE.MeshStandardMaterial({
    map: roadTex.map.clone(),
    roughnessMap: roadTex.roughnessMap.clone(),
    bumpMap: roadTex.bumpMap.clone(),
    bumpScale: 0.08,
    roughness: 0.32,
    metalness: 0.55,
    envMapIntensity: 1.85,
  });
  roadMatEW.map.needsUpdate = true;
  roadMatEW.roughnessMap.needsUpdate = true;
  roadMatEW.bumpMap.needsUpdate = true;
  roadMatEW.map.repeat.set(1, 18);
  roadMatEW.roughnessMap.repeat.set(1, 18);
  roadMatEW.bumpMap.repeat.set(1, 18);

  function addRoadStrip(x, z, length, width, horizontal = false) {
    const mat = horizontal ? roadMatEW : roadMatNS;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
    mesh.rotation.x = -Math.PI / 2;
    if (horizontal) mesh.rotation.z = Math.PI / 2;
    mesh.position.set(x, 0.01, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }

  addRoadStrip(0, 0, CITY_HALF * 2.1, ROAD_WIDTH, false);
  addRoadStrip(68, 0, CITY_HALF * 2.1, ROAD_WIDTH - 2, false);
  addRoadStrip(-68, 0, CITY_HALF * 2.1, ROAD_WIDTH - 2, false);
  addRoadStrip(0, 40, CITY_HALF * 2.0, ROAD_WIDTH - 2, true);
  addRoadStrip(0, -40, CITY_HALF * 2.0, ROAD_WIDTH - 2, true);
  addRoadStrip(0, 120, CITY_HALF * 2.0, ROAD_WIDTH - 2, true);
  addRoadStrip(0, -120, CITY_HALF * 2.0, ROAD_WIDTH - 2, true);

  // Curbs along Main Avenue
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x5d6775, roughness: 0.85 });
  for (const side of [-1, 1]) {
    for (const segZ of [-80, 0, 80]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 62), curbMat);
      curb.position.set(side * (ROAD_WIDTH / 2 + 0.22), 0.06, segZ);
      scene.add(curb);
    }
  }

  // 3. Crosswalks
  const cwTex = createCrosswalkTexture();
  const cwMat = new THREE.MeshStandardMaterial({
    map: cwTex,
    transparent: true,
    roughness: 0.3,
    metalness: 0.3,
    depthWrite: false,
  });

  function addIntersectionCrosswalks(ix, iz) {
    const offset = 8.2;
    for (const d of [
      { x: ix, z: iz + offset, rot: 0 },
      { x: ix, z: iz - offset, rot: 0 },
      { x: ix + offset, z: iz, rot: Math.PI / 2 },
      { x: ix - offset, z: iz, rot: Math.PI / 2 },
    ]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH - 1.2, 3.4), cwMat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = d.rot;
      m.position.set(d.x, 0.025, d.z);
      scene.add(m);
    }
  }
  for (const ix of [-68, 0, 68]) {
    for (const iz of [-40, 40]) addIntersectionCrosswalks(ix, iz);
  }
  addIntersectionCrosswalks(0, 120);
  addIntersectionCrosswalks(0, -120);

  // 4. Detailed Multi-Part Architectural Buildings (NOT plain boxes!)
  const facadeMats = [0, 1, 2].map((v) => {
    const ft = createBuildingFacadeTexture(v);
    return new THREE.MeshStandardMaterial({
      map: ft.map,
      roughnessMap: ft.roughnessMap,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: ft.emissiveMap,
      emissiveIntensity: 0.92,
      roughness: 0.85,
      metalness: 0.12,
      envMapIntensity: 1.4,
    });
  });

  const roofMat = new THREE.MeshStandardMaterial({ color: 0xaab6c8, roughness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x262b34, roughness: 0.82 });
  const awningRedMat = new THREE.MeshStandardMaterial({ color: 0x5c1f1a, roughness: 0.85 });
  const awningBlueMat = new THREE.MeshStandardMaterial({ color: 0x1e3348, roughness: 0.85 });
  const railingMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.6, metalness: 0.7 });

  const signKnigiMat = new THREE.MeshBasicMaterial({
    map: createSignTexture('КНИГИ', { bg: '#4b1614', border: '#ffbf66', fg: '#ffe8b8', font: 'bold 74px sans-serif' }),
  });
  const signCafeMat = new THREE.MeshBasicMaterial({
    map: createSignTexture('КАФЕ', { bg: '#1c2b3a', border: '#7dd3fc', fg: '#e0f2fe', font: 'bold 74px sans-serif' }),
  });

  // Ground reflection pool material helper (fakes glossy puddle reflections cheaply!)
  function addWetReflectionPool(x, z, color, w, l, opacity = 0.24) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, l),
      new THREE.MeshBasicMaterial({
        map: streakTex,
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.022, z);
    scene.add(m);
  }

  function addDetailedBuilding(x, z, w, d, h, variant = 0, shopSign = null) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    // Main masonry body with PBR glossy windows
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMats[variant % facadeMats.length]);
    body.position.y = h / 2;
    body.receiveShadow = true;
    group.add(body);

    // Stone base plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 1.4, d + 0.35), trimMat);
    plinth.position.y = 0.7;
    group.add(plinth);

    // Projecting roof cornice + snow parapet
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.75, d + 1.1), trimMat);
    cornice.position.y = h + 0.15;
    group.add(cornice);

    const snowRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.45, d + 0.9), roofMat);
    snowRoof.position.y = h + 0.75;
    group.add(snowRoof);

    // Rooftop chimneys / ventilation blocks
    const chim = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.2, 1.8), trimMat);
    chim.position.set(w * 0.22, h + 1.8, -d * 0.2);
    group.add(chim);
    const chim2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, 2.2), trimMat);
    chim2.position.set(-w * 0.25, h + 1.4, d * 0.22);
    group.add(chim2);

    // Side facing main avenue gets balconies + shop awnings + wet reflections!
    const facesAvenue = Math.abs(x) < 35;
    const faceSign = x < 0 ? 1 : -1;
    const faceX = faceSign * (w / 2);

    if (facesAvenue) {
      // Ground floor shop awning
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.18, d * 0.86),
        shopSign === 'knigi' ? awningRedMat : awningBlueMat
      );
      awning.position.set(faceX + faceSign * 0.75, 3.65, 0);
      awning.rotation.z = -faceSign * 0.22;
      group.add(awning);

      // Balconies with metal railings on upper floors
      const floors = Math.floor((h - 5) / 4.2);
      for (let f = 1; f <= Math.min(floors, 3); f++) {
        const by = 4.6 + f * 4.1;
        for (const bz of [-d * 0.24, d * 0.24]) {
          const slab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.2, 3.2), trimMat);
          slab.position.set(faceX + faceSign * 0.55, by, bz);
          group.add(slab);
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 3.2), railingMat);
          rail.position.set(faceX + faceSign * 1.05, by + 0.5, bz);
          group.add(rail);
          const snowLedge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 3.2), roofMat);
          snowLedge.position.set(faceX + faceSign * 1.05, by + 0.96, bz);
          group.add(snowLedge);
        }
      }

      // Warm reflection streak cast on the wet road from shopfronts!
      addWetReflectionPool(
        x + faceSign * (w / 2 + 5.5),
        z,
        shopSign === 'knigi' ? 0xffa855 : 0xffcc7a,
        6.5,
        d * 0.95,
        0.16
      );
    }

    if (shopSign === 'knigi' || shopSign === 'cafe') {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 1.5, shopSign === 'knigi' ? 7.2 : 6.2),
        shopSign === 'knigi' ? signKnigiMat : signCafeMat
      );
      sign.position.set(faceX + faceSign * 0.3, 4.45, 0);
      group.add(sign);
      addGlowSprite(
        group,
        faceX + faceSign * 0.65,
        4.45,
        0,
        shopSign === 'knigi' ? 0xffb35c : 0x7dd3fc,
        6.5
      );
    }

    scene.add(group);
    obstacles.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
  }

  // Main Avenue
  addDetailedBuilding(-24, -14, 18, 28, 17, 0, 'knigi');
  addDetailedBuilding(-24, -68, 18, 28, 20, 1, 'cafe');
  addDetailedBuilding(-24, -98, 18, 22, 16, 2);
  addDetailedBuilding(-24, 68, 18, 28, 18, 2, 'knigi');
  addDetailedBuilding(-24, 98, 18, 22, 22, 0);

  addDetailedBuilding(24, -14, 18, 28, 19, 1, 'cafe');
  addDetailedBuilding(24, -68, 18, 28, 16, 0);
  addDetailedBuilding(24, -98, 18, 22, 22, 1);
  addDetailedBuilding(24, 14, 18, 26, 17, 2);
  addDetailedBuilding(24, 68, 18, 28, 20, 1, 'knigi');
  addDetailedBuilding(24, 98, 18, 22, 16, 2);

  for (const bx of [-48, 48, -94, 94]) {
    for (const bz of [-80, -14, 16, 80]) {
      if (bx === -48 && bz === 16) continue;
      addDetailedBuilding(bx, bz, 18, 24, 15 + (Math.abs(bx + bz) % 4) * 3, Math.abs(bx + bz) % 3);
    }
  }

  // 5. Iconic Detailed "ГСК МОТОР" Garage Cooperative
  const gskGroup = new THREE.Group();
  gskGroup.position.set(-22, 0, 14);
  const gskSteelMat = new THREE.MeshStandardMaterial({ color: 0x26384d, roughness: 0.55, metalness: 0.65 });

  for (const pz of [-5.8, 5.8]) {
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.2, 0.4), gskSteelMat);
    p1.position.set(0, 2.6, pz);
    gskGroup.add(p1);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.2, 0.35), gskSteelMat);
    p2.position.set(-1.1, 2.6, pz);
    gskGroup.add(p2);
    // Diagonal truss brace
    const brace = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.14), gskSteelMat);
    brace.position.set(-0.55, 4.3, pz);
    brace.rotation.z = 0.7;
    gskGroup.add(brace);
  }

  const gskSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 1.9, 10.6),
    new THREE.MeshBasicMaterial({
      map: createSignTexture('ГСК МОТОР', { w: 512, h: 128, bg: '#1c3a5e', border: '#cbd5e1', fg: '#e2e8f0', font: 'bold 68px sans-serif' }),
    })
  );
  gskSign.position.set(0, 4.9, 0);
  gskGroup.add(gskSign);

  // Red security kiosk + open barrier
  const kiosk = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 2.3, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x8f241c, roughness: 0.65 })
  );
  kiosk.position.set(0.6, 1.15, 5.0);
  gskGroup.add(kiosk);
  const barrier = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 5.2), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
  barrier.position.set(0.4, 3.6, 2.5);
  barrier.rotation.x = 0.75;
  gskGroup.add(barrier);

  // Detailed garages 16, 17, 18 with slanted snowy roof overhang
  const garageNums = ['16', '17', '18'];
  for (let i = 0; i < 3; i++) {
    const gTex = createGarageDoorTexture(garageNums[i]);
    const gBox = new THREE.Mesh(
      new THREE.BoxGeometry(6.5, 3.3, 4.3),
      [
        new THREE.MeshStandardMaterial({ map: gTex, roughness: 0.68, metalness: 0.35 }),
        new THREE.MeshStandardMaterial({ color: 0x38322e, roughness: 0.9 }),
        roofMat,
        new THREE.MeshStandardMaterial({ color: 0x222222 }),
        new THREE.MeshStandardMaterial({ color: 0x38322e, roughness: 0.9 }),
        new THREE.MeshStandardMaterial({ color: 0x38322e, roughness: 0.9 }),
      ]
    );
    gBox.position.set(-14, 1.65, -4.6 + i * 4.6);
    gskGroup.add(gBox);
    const overhang = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.25, 4.5), roofMat);
    overhang.position.set(-13.7, 3.42, -4.6 + i * 4.6);
    gskGroup.add(overhang);
  }
  scene.add(gskGroup);
  obstacles.push({ minX: -39.5, maxX: -32.5, minZ: 7.2, maxZ: 20.8 });

  // 6. Streetlights with Golden Festive Stars, Glare Sprites & Wet Road Reflections!
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1d232d, roughness: 0.55, metalness: 0.7 });
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3d4 });
  const starGoldMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });
  const garlandMat = new THREE.MeshBasicMaterial({ color: 0xffd073 });

  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.72 : 0.34;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  starShape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.1, bevelEnabled: false });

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

      const bx = lx - side * 1.65;
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.35), lampBulbMat);
      bulb.position.set(bx, 7.95, z);
      scene.add(bulb);

      // Zero-cost soft lens glare sprite on lamp!
      addGlowSprite(scene, bx, 7.95, z, 0xffd584, 7.5);

      // Golden festive star + soft glow halo
      const star = new THREE.Mesh(starGeo, starGoldMat);
      star.position.set(lx - side * 0.55, 6.2, z);
      scene.add(star);
      addGlowSprite(scene, lx - side * 0.55, 6.2, z, 0xffb84d, 4.2);

      // Shimmering elongated reflection pool on the wet road!
      addWetReflectionPool(bx * 0.72, z, 0xffcc77, 4.6, 15.0, 0.2);
    }

    // Overhead glowing golden light garlands
    if (Math.abs(z) <= 110 && z % 44 === 0) {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-(ROAD_WIDTH / 2 + 1.4), 7.6, z),
        new THREE.Vector3(0, 6.4, z),
        new THREE.Vector3(ROAD_WIDTH / 2 + 1.4, 7.6, z)
      );
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.08, 5, false), garlandMat);
      scene.add(tube);
      addGlowSprite(scene, 0, 6.5, z, 0xffd17a, 9.0);
    }
  }

  // 7. Overhead Road Sign Gantry: ↑ ЦЕНТР / ТЕАТР →
  const gantryZ = -26;
  const gP1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 8.4, 8), poleMat);
  gP1.position.set(-8.6, 4.2, gantryZ);
  scene.add(gP1);
  const gP2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 8.4, 8), poleMat);
  gP2.position.set(8.6, 4.2, gantryZ);
  scene.add(gP2);
  const gBeam = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.28, 0.28), poleMat);
  gBeam.position.set(0, 7.6, gantryZ);
  scene.add(gBeam);
  const roadBoard = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 3.2, 0.22),
    new THREE.MeshBasicMaterial({ map: createRoadSignBoardTexture() })
  );
  roadBoard.position.set(2.2, 7.6, gantryZ + 0.16);
  scene.add(roadBoard);

  // 8. Traffic Lights with Glowing Halos + "МОСТОВАЯ"
  const pedSignMat = new THREE.MeshBasicMaterial({ map: createPedestrianSignTexture() });
  const mostovayaMat = new THREE.MeshBasicMaterial({
    map: createSignTexture('МОСТОВАЯ', { bg: '#1e3a8a', border: '#e2e8f0', fg: '#ffffff', font: 'bold 54px sans-serif' }),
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
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 0.3), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 }));
    box.position.set(0, 4.25, 0.14);
    g.add(box);

    const red = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    red.position.set(0, 4.6, 0.28);
    g.add(red);
    const redGlow = addGlowSprite(g, 0, 4.6, 0.34, 0xff2b2b, 2.0);

    const green = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    green.position.set(0, 3.9, 0.28);
    g.add(green);
    const greenGlow = addGlowSprite(g, 0, 3.9, 0.34, 0x22ff66, 2.0);

    if (addStreetSign) {
      const ss = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 0.08), mostovayaMat);
      ss.position.set(0, 5.05, 0.08);
      g.add(ss);
    }

    scene.add(g);
    trafficLightGroups.push({ red, green, redGlow, greenGlow, phase: (x + z) % 2 === 0 ? 0 : 1 });
  }

  addTrafficLight(-8.5, 31.5, 0, true);
  addTrafficLight(8.5, 31.5, 0, false);
  addTrafficLight(-8.5, -31.5, 0, false);
  addTrafficLight(8.5, -31.5, 0, false);

  // 9. Snow-dusted Winter Pine Trees
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2b1e16, roughness: 0.95 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x1c3526, roughness: 0.88 });

  function addWinterPine(x, z, scale = 1) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.2, 6), trunkMat);
    trunk.position.y = 1.1;
    g.add(trunk);
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(2.0 - i * 0.45, 3.4 - i * 0.4, 7), pineMat);
      c.position.y = 3.0 + i * 1.6;
      g.add(c);
      const s = new THREE.Mesh(new THREE.ConeGeometry(1.55 - i * 0.35, 1.3 - i * 0.2, 7), snowMat);
      s.position.y = 4.0 + i * 1.55;
      g.add(s);
    }
    scene.add(g);
  }
  for (const [tx, tz, sc] of [
    [-12, 26, 1.0], [12, 28, 1.1], [12, -52, 0.95], [-12, -52, 1.05],
    [12, 54, 1.0], [-12, 54, 1.15], [38, 22, 1.2], [38, -22, 1.1],
  ]) {
    addWinterPine(tx, tz, sc);
  }

  function update(time) {
    const phase = Math.floor(time / 6) % 2;
    for (const tl of trafficLightGroups) {
      const isGreen = (tl.phase + phase) % 2 === 0;
      tl.green.material.color.setHex(isGreen ? 0x22ff66 : 0x0b2a14);
      tl.red.material.color.setHex(isGreen ? 0x2a0d0d : 0xff2b2b);
      tl.greenGlow.visible = isGreen;
      tl.redGlow.visible = !isGreen;
    }
  }

  return { obstacles, update, glowTex, streakTex };
}
