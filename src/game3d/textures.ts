import * as THREE from 'three';
import type { DieValue, TrackTileType } from '../game/types';

export interface TextureBundle {
  chassisColor: THREE.CanvasTexture;
  chassisBump: THREE.CanvasTexture;
  cosmosBedColor: THREE.CanvasTexture;
  cosmosBedBump: THREE.CanvasTexture;
  slateBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  tileFaces: Record<string, THREE.CanvasTexture>;
  dieFaces: Record<DieValue, THREE.CanvasTexture>;
  horseBadges: Record<number, THREE.CanvasTexture>;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  tex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Brushed Dark-Space Titanium / Cosmic Obsidian texture for the floating board chassis.
 */
function createCosmicChassisTextures(maxAnisotropy: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [cCanvas, ctx] = makeCanvas(512, 512);
  const [bCanvas, bCtx] = makeCanvas(512, 512);

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#0f1428');
  grad.addColorStop(0.5, '#171d38');
  grad.addColorStop(1, '#0c1020');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  // Fine horizontal brushed titanium grain
  for (let i = 0; i < 240; i++) {
    const y = (i / 240) * 512;
    const bright = i % 2 === 0;
    ctx.strokeStyle = bright ? 'rgba(130, 165, 235, 0.055)' : 'rgba(4, 6, 16, 0.16)';
    ctx.lineWidth = 1.4;
    bCtx.strokeStyle = bright ? 'rgba(165,165,165,0.22)' : 'rgba(90,90,90,0.22)';
    bCtx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(512, y);
    bCtx.stroke();
  }

  return {
    color: configureTexture(new THREE.CanvasTexture(cCanvas), maxAnisotropy, true, 2, 2),
    bump: configureTexture(new THREE.CanvasTexture(bCanvas), maxAnisotropy, false, 2, 2),
  };
}

/**
 * Deep Nebula Star-Chart Playing Bed texture (midnight indigo + violet nebula glow + fine celestial geometry).
 */
function createCosmosBedTextures(maxAnisotropy: number): {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const [cCanvas, ctx] = makeCanvas(512, 512);
  const [bCanvas, bCtx] = makeCanvas(512, 512);

  // Deep cosmic nebula gradient
  const radial = ctx.createRadialGradient(256, 256, 18, 256, 256, 360);
  radial.addColorStop(0, '#1e1b4b');
  radial.addColorStop(0.42, '#111633');
  radial.addColorStop(0.78, '#090d21');
  radial.addColorStop(1, '#050714');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle cyan & violet nebula clouds
  const neb1 = ctx.createRadialGradient(130, 150, 10, 130, 150, 180);
  neb1.addColorStop(0, 'rgba(56, 189, 248, 0.15)');
  neb1.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = neb1;
  ctx.fillRect(0, 0, 512, 512);

  const neb2 = ctx.createRadialGradient(385, 365, 10, 385, 365, 190);
  neb2.addColorStop(0, 'rgba(168, 85, 247, 0.18)');
  neb2.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = neb2;
  ctx.fillRect(0, 0, 512, 512);

  // Fine concentric orbital astrolabe hairlines
  ctx.strokeStyle = 'rgba(186, 210, 255, 0.11)';
  ctx.lineWidth = 1.25;
  for (const r of [90, 165, 232]) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Deterministic subtle stardust
  let seed = 8191;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 420; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const rad = rand() > 0.9 ? 1.7 : 0.9;
    ctx.fillStyle = rand() > 0.7 ? 'rgba(186, 230, 253, 0.45)' : 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2000; i++) {
    bCtx.fillStyle = rand() > 0.5 ? 'rgba(155,155,155,0.18)' : 'rgba(105,105,105,0.18)';
    bCtx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  return {
    color: configureTexture(new THREE.CanvasTexture(cCanvas), maxAnisotropy, true, 1, 1),
    bump: configureTexture(new THREE.CanvasTexture(bCanvas), maxAnisotropy, false, 2, 2),
  };
}

function createSlateBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [bCanvas, bCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i++) {
    bCtx.strokeStyle = i % 2 === 0 ? 'rgba(105,105,105,0.28)' : 'rgba(150,150,150,0.22)';
    bCtx.lineWidth = 1.5;
    bCtx.beginPath();
    const y0 = (i / 16) * 256;
    for (let x = 0; x <= 256; x += 16) {
      const yy = y0 + Math.sin(x * 0.04 + i) * 10;
      if (x === 0) bCtx.moveTo(x, yy);
      else bCtx.lineTo(x, yy);
    }
    bCtx.stroke();
  }
  return configureTexture(new THREE.CanvasTexture(bCanvas), maxAnisotropy, false, 1, 1);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(2, 4, 14, 0.72)');
  grad.addColorStop(0.55, 'rgba(2, 4, 14, 0.3)');
  grad.addColorStop(1, 'rgba(2, 4, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawCosmicTileFace(
  bg: string,
  border: string,
  glyphColor: string,
  glyph: string,
  subLabel: string | null,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle luminous top sheen
  const grad = ctx.createRadialGradient(128, 112, 20, 128, 128, 160);
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Crisp precision hairline outer border
  ctx.strokeStyle = border;
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, 236, 236);

  // Inner celestial hairline
  ctx.strokeStyle = 'rgba(226, 232, 255, 0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 208, 208);

  if (glyph) {
    ctx.fillStyle = glyphColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = subLabel
      ? '800 90px "Bricolage Grotesque", system-ui, sans-serif'
      : '800 110px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.fillText(glyph, 128, subLabel ? 104 : 132);
  }

  if (subLabel) {
    ctx.fillStyle = glyphColor;
    ctx.font = '700 32px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(subLabel, 128, 194);
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
}

function createDieFaceTexture(value: DieValue, maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);

  // Starlight Pearl Ivory face for effortless contrast against deep cosmos
  const grad = ctx.createRadialGradient(108, 96, 16, 128, 128, 175);
  grad.addColorStop(0, '#f8fbff');
  grad.addColorStop(0.75, '#e6ecf8');
  grad.addColorStop(1, '#c8d2e8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(130, 150, 190, 0.42)';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 232, 232);

  // Traditional Vietnamese dice: faces 1 and 4 are crimson red
  const isRed = value === 1 || value === 4;
  const pipColor = isRed ? '#e11d48' : '#111827';
  const r = value === 1 ? 34 : 21;

  const P: Record<DieValue, [number, number][]> = {
    1: [[128, 128]],
    2: [[72, 72], [184, 184]],
    3: [[70, 70], [128, 128], [186, 186]],
    4: [[74, 74], [182, 74], [74, 182], [182, 182]],
    5: [[72, 72], [184, 72], [128, 128], [72, 184], [184, 184]],
    6: [[74, 62], [182, 62], [74, 128], [182, 128], [74, 194], [182, 194]],
  };

  for (const [cx, cy] of P[value]) {
    ctx.beginPath();
    ctx.arc(cx, cy + 2, r + 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = pipColor;
    ctx.fill();
  }

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
}

function createHorseBadgeTexture(num: number, maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);

  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.fillStyle = '#090d1c';
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#93c5fd';
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 68px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 64, 68);

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
}

export function createTextureBundle(maxAnisotropy: number): TextureBundle {
  const chassis = createCosmicChassisTextures(maxAnisotropy);
  const bed = createCosmosBedTextures(maxAnisotropy);
  const slateBump = createSlateBumpTexture(maxAnisotropy);
  const contactShadow = createContactShadowTexture();

  // Sleek Cosmic Obsidian tiles with luminous high-contrast celestial markings
  const tileFaces: Record<string, THREE.CanvasTexture> = {
    normal: drawCosmicTileFace('#18203a', '#3c4c7a', '#cbd5e1', '', null, maxAnisotropy),
    safe_star: drawCosmicTileFace('#282216', '#eab308', '#fde047', '★', 'AN TOÀN', maxAnisotropy),
    turbo: drawCosmicTileFace('#0f2c2a', '#10b981', '#5eead4', '»', 'VỌT +4', maxAnisotropy),
    twist: drawCosmicTileFace('#241740', '#8b5cf6', '#d8b4fe', '⚡', 'LẬT KÈO', maxAnisotropy),
    mine_pad: drawCosmicTileFace('#241c24', '#94a3b8', '#e2e8f0', '●', 'GÀI MÌN', maxAnisotropy),
    duel: drawCosmicTileFace('#331524', '#f43f5e', '#fda4af', '⚔', 'ĐẤU ĐÔI', maxAnisotropy),
    taixiu: drawCosmicTileFace('#332016', '#f97316', '#fdba74', 'TX', 'TÀI XỈU', maxAnisotropy),
    gate_0: drawCosmicTileFace('#3b1620', '#ef4444', '#fca5a5', '⚑', 'CỔNG ĐỎ', maxAnisotropy),
    gate_1: drawCosmicTileFace('#382610', '#f59e0b', '#fde68a', '⚑', 'CỔNG VÀNG', maxAnisotropy),
    gate_2: drawCosmicTileFace('#13294d', '#3b82f6', '#93c5fd', '⚑', 'CỔNG XANH', maxAnisotropy),
    gate_3: drawCosmicTileFace('#2b174a', '#a855f7', '#e9d5ff', '⚑', 'CỔNG TÍM', maxAnisotropy),
  };

  // Ascending Victory Stairways 1..4 per corner team
  const stairColors: [string, string, string][] = [
    ['#451722', '#f87171', '#fecaca'],
    ['#422c10', '#fbbf24', '#fef08a'],
    ['#15305c', '#60a5fa', '#dbeafe'],
    ['#321857', '#c084fc', '#f3e8ff'],
  ];
  for (let c = 0; c < 4; c++) {
    const [bg, border, accent] = stairColors[c];
    for (let s = 1; s <= 4; s++) {
      tileFaces[`home_${c}_${s}`] = drawCosmicTileFace(
        bg,
        border,
        accent,
        String(s),
        null,
        maxAnisotropy
      );
    }
  }

  const dieFaces: Record<DieValue, THREE.CanvasTexture> = {
    1: createDieFaceTexture(1, maxAnisotropy),
    2: createDieFaceTexture(2, maxAnisotropy),
    3: createDieFaceTexture(3, maxAnisotropy),
    4: createDieFaceTexture(4, maxAnisotropy),
    5: createDieFaceTexture(5, maxAnisotropy),
    6: createDieFaceTexture(6, maxAnisotropy),
  };

  const horseBadges: Record<number, THREE.CanvasTexture> = {
    1: createHorseBadgeTexture(1, maxAnisotropy),
    2: createHorseBadgeTexture(2, maxAnisotropy),
    3: createHorseBadgeTexture(3, maxAnisotropy),
    4: createHorseBadgeTexture(4, maxAnisotropy),
  };

  const allTextures: THREE.Texture[] = [
    chassis.color,
    chassis.bump,
    bed.color,
    bed.bump,
    slateBump,
    contactShadow,
    ...Object.values(tileFaces),
    ...Object.values(dieFaces),
    ...Object.values(horseBadges),
  ];

  return {
    chassisColor: chassis.color,
    chassisBump: chassis.bump,
    cosmosBedColor: bed.color,
    cosmosBedBump: bed.bump,
    slateBump,
    contactShadow,
    tileFaces,
    dieFaces,
    horseBadges,
    dispose: () => {
      for (const t of allTextures) t.dispose();
    },
  };
}

export function getTileFaceKey(type: TrackTileType, ownerCorner?: number): string {
  if (type === 'start_gate' && ownerCorner !== undefined) {
    return `gate_${ownerCorner}`;
  }
  return type;
}
