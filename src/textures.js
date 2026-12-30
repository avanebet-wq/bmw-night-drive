import * as THREE from 'three';

function createCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function createWetRoadTextures() {
  const size = 512;
  const diffC = createCanvas(size, size);
  const ctx = diffC.getContext('2d');
  const roughC = createCanvas(size, size);
  const rctx = roughC.getContext('2d');

  // Dark wet asphalt base
  ctx.fillStyle = '#1b1f26';
  ctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#383838'; // shiny wet base
  rctx.fillRect(0, 0, size, size);

  // Subtle grain & tire wear ruts
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 22 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Wet mirror-like tire tracks running along V axis
  const rutPositions = [0.22, 0.34, 0.66, 0.78];
  for (const rp of rutPositions) {
    const rx = rp * size;
    const g = ctx.createLinearGradient(rx - 22, 0, rx + 22, 0);
    g.addColorStop(0, 'rgba(10,12,16,0)');
    g.addColorStop(0.5, 'rgba(8,10,14,0.55)');
    g.addColorStop(1, 'rgba(10,12,16,0)');
    ctx.fillStyle = g;
    ctx.fillRect(rx - 22, 0, 44, size);

    const rg = rctx.createLinearGradient(rx - 20, 0, rx + 20, 0);
    rg.addColorStop(0, 'rgba(30,30,30,0)');
    rg.addColorStop(0.5, 'rgba(10,10,10,0.85)'); // very glossy wet rut
    rg.addColorStop(1, 'rgba(30,30,30,0)');
    rctx.fillStyle = rg;
    rctx.fillRect(rx - 20, 0, 40, size);
  }

  // Snow/slush along outer road edges
  const leftSnow = ctx.createLinearGradient(0, 0, 58, 0);
  leftSnow.addColorStop(0, 'rgba(180,192,208,0.82)');
  leftSnow.addColorStop(0.45, 'rgba(120,130,148,0.38)');
  leftSnow.addColorStop(1, 'rgba(30,34,42,0)');
  ctx.fillStyle = leftSnow;
  ctx.fillRect(0, 0, 58, size);

  const rightSnow = ctx.createLinearGradient(size - 58, 0, size, 0);
  rightSnow.addColorStop(0, 'rgba(30,34,42,0)');
  rightSnow.addColorStop(0.55, 'rgba(120,130,148,0.38)');
  rightSnow.addColorStop(1, 'rgba(180,192,208,0.82)');
  ctx.fillStyle = rightSnow;
  ctx.fillRect(size - 58, 0, 58, size);

  // Rough snow edges in roughnessMap
  const rSnowL = rctx.createLinearGradient(0, 0, 62, 0);
  rSnowL.addColorStop(0, '#dadada');
  rSnowL.addColorStop(1, 'rgba(56,56,56,0)');
  rctx.fillStyle = rSnowL;
  rctx.fillRect(0, 0, 62, size);

  const rSnowR = rctx.createLinearGradient(size - 62, 0, size, 0);
  rSnowR.addColorStop(0, 'rgba(56,56,56,0)');
  rSnowR.addColorStop(1, '#dadada');
  rctx.fillStyle = rSnowR;
  rctx.fillRect(size - 62, 0, 62, size);

  // Center dashed lane markings
  ctx.fillStyle = 'rgba(220,226,235,0.68)';
  for (let y = 18; y < size; y += 96) {
    ctx.fillRect(size / 2 - 4, y, 8, 52);
  }

  // Subtle puddle blotches in roughness
  for (let i = 0; i < 16; i++) {
    const px = 70 + Math.random() * (size - 140);
    const py = Math.random() * size;
    const rad = 24 + Math.random() * 48;
    const pg = rctx.createRadialGradient(px, py, 2, px, py, rad);
    pg.addColorStop(0, 'rgba(6,6,6,0.9)');
    pg.addColorStop(1, 'rgba(56,56,56,0)');
    rctx.fillStyle = pg;
    rctx.beginPath();
    rctx.arc(px, py, rad, 0, Math.PI * 2);
    rctx.fill();
  }

  const map = new THREE.CanvasTexture(diffC);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap };
}

export function createBuildingFacadeTexture(variant = 0) {
  const c = createCanvas(512, 512);
  const ctx = c.getContext('2d');

  const palettes = [
    { wall: '#3c2a24', trim: '#281d1a', accent: '#6d3e2c' }, // warm dark brick
    { wall: '#2e323c', trim: '#22262e', accent: '#485060' }, // slate plaster
    { wall: '#3f352e', trim: '#2b241f', accent: '#5a4b40' }, // classic beige-brown
  ];
  const p = palettes[variant % palettes.length];
  ctx.fillStyle = p.wall;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal cornices
  ctx.fillStyle = p.trim;
  for (let y = 0; y < 512; y += 128) {
    ctx.fillRect(0, y, 512, 10);
  }

  // Snow dust on ledges
  ctx.fillStyle = 'rgba(210,222,238,0.4)';
  for (let y = 0; y < 512; y += 128) {
    ctx.fillRect(0, y - 3, 512, 4);
  }

  // Apartment windows (upper 3 floors)
  const emissiveC = createCanvas(512, 512);
  const ectx = emissiveC.getContext('2d');
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 512, 512);

  const cols = 6;
  const rows = 4;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const wx = 26 + col * 80;
      const wy = 24 + r * 124;
      const ww = 46;
      const wh = r === rows - 1 ? 82 : 66;

      // Window frame
      ctx.fillStyle = '#181a1f';
      ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

      // Ground floor shop windows are mostly warmly lit
      const isShop = r === rows - 1;
      const lit = isShop ? Math.random() > 0.12 : Math.random() > 0.42;

      if (lit) {
        const warm = isShop || Math.random() > 0.25;
        const color = warm
          ? (Math.random() > 0.4 ? '#ffbe66' : '#ff9e44')
          : '#b7d4ff';
        ctx.fillStyle = color;
        ctx.fillRect(wx, wy, ww, wh);
        ectx.fillStyle = color;
        ectx.fillRect(wx, wy, ww, wh);
      } else {
        ctx.fillStyle = '#121824';
        ctx.fillRect(wx, wy, ww, wh);
      }

      // Mullion crossbars
      ctx.fillStyle = '#1c1f26';
      ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      ctx.fillRect(wx, wy + wh / 2 - 2, ww, 4);
      ectx.fillStyle = '#000000';
      ectx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
      ectx.fillRect(wx, wy + wh / 2 - 2, ww, 4);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const emissiveMap = new THREE.CanvasTexture(ectx);
  emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  return { map, emissiveMap };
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
  return new THREE.CanvasTexture(c);
}

export function createCrosswalkTexture() {
  const c = createCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(225,232,242,0.78)';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(16 + i * 62, 18, 36, 220);
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

export function createGarageDoorTexture(numText) {
  const c = createCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#473026';
  ctx.fillRect(0, 0, 256, 256);
  // Metal slats
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, y, 256, 2);
  }
  // Center seam
  ctx.fillStyle = '#1f1410';
  ctx.fillRect(126, 0, 4, 256);
  // Stencil number
  ctx.fillStyle = '#dbe2ea';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(numText, 128, 72);
  // Snow at bottom
  ctx.fillStyle = 'rgba(200,215,232,0.6)';
  ctx.fillRect(0, 232, 256, 24);
  return new THREE.CanvasTexture(c);
}

export function createRoadSignBoardTexture() {
  const c = createCanvas(512, 256);
  const ctx = c.getContext('2d');
  // Top white panel: ↑ ЦЕНТР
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

  // Bottom blue panel: ТЕАТР →
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 134, 512, 122);
  ctx.strokeStyle = '#e5ebf2';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 138, 504, 114);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ТЕАТР  →', 256, 196);
  return new THREE.CanvasTexture(c);
}

export function createPedestrianSignTexture() {
  const c = createCanvas(128, 128);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e6f52c'; // high-vis yellow border
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(14, 14, 100, 100);
  // White triangle
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(64, 24);
  ctx.lineTo(104, 102);
  ctx.lineTo(24, 102);
  ctx.closePath();
  ctx.fill();
  // Little pedestrian icon
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(64, 50, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(59, 59, 10, 22);
  ctx.fillRect(52, 81, 8, 14);
  ctx.fillRect(68, 81, 8, 14);
  return new THREE.CanvasTexture(c);
}
