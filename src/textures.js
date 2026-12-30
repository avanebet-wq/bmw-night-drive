import * as THREE from 'three';

function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Generates a rich equirectangular night-city environment map for real-time PBR reflections
 * on car paint, glass, chrome, wet asphalt, and puddles (almost zero GPU cost!).
 */
export function createNightCityEnvMap(renderer) {
  const c = createCanvas(512, 256);
  const ctx = c.getContext('2d');

  // Deep overcast winter night sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 140);
  sky.addColorStop(0, '#0a1222');
  sky.addColorStop(0.55, '#19263e');
  sky.addColorStop(1, '#2d3b54');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 140);

  // Dark wet street horizon bounce
  const ground = ctx.createLinearGradient(0, 140, 0, 256);
  ground.addColorStop(0, '#1e2430');
  ground.addColorStop(0.5, '#0e131b');
  ground.addColorStop(1, '#080b10');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 140, 512, 116);

  // City silhouette band along horizon
  ctx.fillStyle = '#111622';
  for (let x = 0; x < 512; x += 22) {
    const h = 18 + Math.random() * 44;
    ctx.fillRect(x, 140 - h, 20, h);
  }

  // Warm glowing streetlamp & window light spots for crisp reflections on car paint/glass
  for (let i = 0; i < 48; i++) {
    const x = Math.random() * 512;
    const y = 100 + Math.random() * 52;
    const r = 4 + Math.random() * 14;
    const isWarm = Math.random() > 0.28;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    if (isWarm) {
      g.addColorStop(0, 'rgba(255, 220, 150, 0.95)');
      g.addColorStop(0.4, 'rgba(255, 165, 70, 0.45)');
      g.addColorStop(1, 'rgba(255, 140, 40, 0)');
    } else {
      g.addColorStop(0, 'rgba(200, 230, 255, 0.9)');
      g.addColorStop(0.4, 'rgba(110, 170, 255, 0.35)');
      g.addColorStop(1, 'rgba(80, 130, 255, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const equirect = new THREE.CanvasTexture(c);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();
  return envRT.texture;
}

/**
 * Soft radial glow sprite texture for zero-cost cinematic lens glare on lamps, stars, headlights, taillights.
 */
export function createGlowTexture() {
  const c = createCanvas(128, 128);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.72)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/**
 * Elongated vertical reflection streak texture to place on the wet road under lamps & headlights.
 */
export function createReflectionStreakTexture() {
  const c = createCanvas(64, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 128, 2, 32, 128, 120);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.38)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.translate(32, 128);
  ctx.scale(0.48, 1.0);
  ctx.translate(-32, -128);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  ctx.restore();
  return new THREE.CanvasTexture(c);
}

/**
 * High-res PBR wet asphalt texture set: diffuse, roughness (mirror puddles!), and bump/normal detail.
 */
export function createWetRoadTextures() {
  const size = 512;
  const diffC = createCanvas(size, size);
  const ctx = diffC.getContext('2d');
  const roughC = createCanvas(size, size);
  const rctx = roughC.getContext('2d');
  const bumpC = createCanvas(size, size);
  const bctx = bumpC.getContext('2d');

  // Rich wet dark asphalt base
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#5a5a5a'; // semi-wet asphalt
  rctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Fine aggregate asphalt noise
  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 18 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.35)`;
    ctx.fillRect(x, y, 2, 2);

    const bv = 95 + Math.floor(Math.random() * 65);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, 2);
  }

  // Glossy wet wheel channels
  const rutPositions = [0.22, 0.34, 0.66, 0.78];
  for (const rp of rutPositions) {
    const rx = rp * size;
    const g = ctx.createLinearGradient(rx - 26, 0, rx + 26, 0);
    g.addColorStop(0, 'rgba(6,8,12,0)');
    g.addColorStop(0.5, 'rgba(6,8,12,0.6)');
    g.addColorStop(1, 'rgba(6,8,12,0)');
    ctx.fillStyle = g;
    ctx.fillRect(rx - 26, 0, 52, size);

    const rg = rctx.createLinearGradient(rx - 24, 0, rx + 24, 0);
    rg.addColorStop(0, 'rgba(18,18,18,0)');
    rg.addColorStop(0.5, 'rgba(6,6,6,0.95)'); // near-mirror wet rut
    rg.addColorStop(1, 'rgba(18,18,18,0)');
    rctx.fillStyle = rg;
    rctx.fillRect(rx - 24, 0, 48, size);
  }

  // Large smooth puddles (mirror roughness + smooth flat bump!)
  for (let i = 0; i < 18; i++) {
    const px = 64 + Math.random() * (size - 128);
    const py = Math.random() * size;
    const rad = 28 + Math.random() * 58;

    const dg = ctx.createRadialGradient(px, py, 2, px, py, rad);
    dg.addColorStop(0, 'rgba(8,10,16,0.52)');
    dg.addColorStop(1, 'rgba(24,28,36,0)');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();

    const pg = rctx.createRadialGradient(px, py, 2, px, py, rad);
    pg.addColorStop(0, 'rgba(3,3,3,1)'); // glass-like puddle
    pg.addColorStop(0.7, 'rgba(14,14,14,0.85)');
    pg.addColorStop(1, 'rgba(90,90,90,0)');
    rctx.fillStyle = pg;
    rctx.beginPath();
    rctx.arc(px, py, rad, 0, Math.PI * 2);
    rctx.fill();

    const bg = bctx.createRadialGradient(px, py, 2, px, py, rad);
    bg.addColorStop(0, 'rgba(128,128,128,1)'); // perfectly flat water surface
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.fillStyle = bg;
    bctx.beginPath();
    bctx.arc(px, py, rad, 0, Math.PI * 2);
    bctx.fill();
  }

  // Slushy snow edges along curbs
  const leftSnow = ctx.createLinearGradient(0, 0, 64, 0);
  leftSnow.addColorStop(0, 'rgba(192,204,220,0.9)');
  leftSnow.addColorStop(0.45, 'rgba(115,126,144,0.42)');
  leftSnow.addColorStop(1, 'rgba(24,28,36,0)');
  ctx.fillStyle = leftSnow;
  ctx.fillRect(0, 0, 64, size);

  const rightSnow = ctx.createLinearGradient(size - 64, 0, size, 0);
  rightSnow.addColorStop(0, 'rgba(24,28,36,0)');
  rightSnow.addColorStop(0.55, 'rgba(115,126,144,0.42)');
  rightSnow.addColorStop(1, 'rgba(192,204,220,0.9)');
  ctx.fillStyle = rightSnow;
  ctx.fillRect(size - 64, 0, 64, size);

  const rSnowL = rctx.createLinearGradient(0, 0, 66, 0);
  rSnowL.addColorStop(0, '#eaeaea');
  rSnowL.addColorStop(1, 'rgba(90,90,90,0)');
  rctx.fillStyle = rSnowL;
  rctx.fillRect(0, 0, 66, size);

  const rSnowR = rctx.createLinearGradient(size - 66, 0, size, 0);
  rSnowR.addColorStop(0, 'rgba(90,90,90,0)');
  rSnowR.addColorStop(1, '#eaeaea');
  rctx.fillStyle = rSnowR;
  rctx.fillRect(size - 66, 0, 66, size);

  // Dashed lane marking
  ctx.fillStyle = 'rgba(225,232,242,0.75)';
  for (let y = 18; y < size; y += 96) {
    ctx.fillRect(size / 2 - 4, y, 8, 52);
  }

  const map = new THREE.CanvasTexture(diffC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap, bumpMap };
}

/**
 * Detailed brick/plaster building facade PBR textures with recessed window frames, mullions,
 * warm interior curtains, and separate emissive + roughness maps (glass is shiny, brick is rough!).
 */
export function createBuildingFacadeTexture(variant = 0) {
  const c = createCanvas(512, 512);
  const ctx = c.getContext('2d');
  const emissiveC = createCanvas(512, 512);
  const ectx = emissiveC.getContext('2d');
  const roughC = createCanvas(512, 512);
  const rctx = roughC.getContext('2d');

  const palettes = [
    { wall: '#4a3128', brick: '#3b251e', trim: '#291c18' }, // rich red-brown brick
    { wall: '#323946', brick: '#282e39', trim: '#1f242d' }, // classic grey-blue plaster
    { wall: '#473c32', brick: '#382f27', trim: '#261f1a' }, // warm beige-stone
  ];
  const p = palettes[variant % palettes.length];

  ctx.fillStyle = p.wall;
  ctx.fillRect(0, 0, 512, 512);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 512, 512);
  rctx.fillStyle = '#dcdcdc'; // matte brick/plaster
  rctx.fillRect(0, 0, 512, 512);

  // Subtle brick/masonry courses
  for (let y = 0; y < 512; y += 16) {
    ctx.fillStyle = p.brick;
    ctx.fillRect(0, y, 512, 2);
    const offset = (y / 16) % 2 === 0 ? 0 : 18;
    for (let x = offset; x < 512; x += 36) {
      ctx.fillRect(x, y, 2, 16);
    }
  }

  // Horizontal cornices + snow dust
  for (let y = 0; y < 512; y += 128) {
    ctx.fillStyle = p.trim;
    ctx.fillRect(0, y, 512, 12);
    ctx.fillStyle = 'rgba(215,226,240,0.52)';
    ctx.fillRect(0, y - 3, 512, 4);
  }

  // Windows (glossy glass in roughnessMap!)
  const cols = 6;
  const rows = 4;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const wx = 22 + col * 81;
      const wy = 22 + r * 124;
      const ww = 50;
      const wh = r === rows - 1 ? 86 : 68;

      // Outer stone sill & lintel
      ctx.fillStyle = p.trim;
      ctx.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
      ctx.fillStyle = 'rgba(215,226,240,0.45)';
      ctx.fillRect(wx - 6, wy + wh + 2, ww + 12, 4);

      // Glossy glass region in roughnessMap
      rctx.fillStyle = '#141414';
      rctx.fillRect(wx, wy, ww, wh);

      const isShop = r === rows - 1;
      const lit = isShop ? Math.random() > 0.08 : Math.random() > 0.38;

      if (lit) {
        const warm = isShop || Math.random() > 0.25;
        const grad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        if (warm) {
          grad.addColorStop(0, '#ffd485');
          grad.addColorStop(1, '#d97724');
        } else {
          grad.addColorStop(0, '#cfe4ff');
          grad.addColorStop(1, '#6b9be0');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(wx, wy, ww, wh);
        ectx.fillStyle = grad;
        ectx.fillRect(wx, wy, ww, wh);

        // Subtle interior curtain shadow
        ectx.fillStyle = 'rgba(0,0,0,0.22)';
        ectx.fillRect(wx, wy, 10, wh);
        ectx.fillRect(wx + ww - 10, wy, 10, wh);
      } else {
        ctx.fillStyle = '#141c2c';
        ctx.fillRect(wx, wy, ww, wh);
      }

      // Mullion crossbars
      ctx.fillStyle = '#1a1e26';
      ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      ctx.fillRect(wx, wy + wh / 2 - 2, ww, 4);
      ectx.fillStyle = '#000000';
      ectx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      ectx.fillRect(wx, wy + wh / 2 - 2, ww, 4);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const emissiveMap = new THREE.CanvasTexture(ectx);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, emissiveMap, roughnessMap };
}

export function createSignTexture(text, opts = {}) {
  const {
    w = 512,
    h = 128,
    bg = '#1b3a66',
    border = '#dce6f5',
    fg = '#ffffff',
    font = 'bold 58px sans-serif',
  } = opts;
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
  }
  ctx.fillStyle = fg;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createCrosswalkTexture() {
  const c = createCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(225,232,242,0.82)';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(16 + i * 62, 18, 36, 220);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createGarageDoorTexture(numText) {
  const c = createCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4c3227';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.fillStyle = '#1b110d';
  ctx.fillRect(126, 0, 4, 256);
  // Metal handle & padlock
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(114, 146, 10, 24);
  ctx.fillRect(132, 146, 10, 24);
  // Number stencil
  ctx.fillStyle = '#e5ebf2';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(numText, 128, 72);
  ctx.fillStyle = 'rgba(205,218,236,0.7)';
  ctx.fillRect(0, 228, 256, 28);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createRoadSignBoardTexture() {
  const c = createCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e5ebf2';
  ctx.fillRect(0, 0, 512, 122);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 114);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('↑  ЦЕНТР', 256, 62);

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 134, 512, 122);
  ctx.strokeStyle = '#e5ebf2';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 138, 504, 114);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ТЕАТР  →', 256, 196);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createPedestrianSignTexture() {
  const c = createCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e6f52c';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(14, 14, 100, 100);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(64, 24);
  ctx.lineTo(104, 102);
  ctx.lineTo(24, 102);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(64, 50, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(59, 59, 10, 22);
  ctx.fillRect(52, 81, 8, 14);
  ctx.fillRect(68, 81, 8, 14);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
