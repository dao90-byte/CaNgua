import * as THREE from 'three';
import { HOME_STAIR_COORDS, TRACK_TILES } from '../game/board';
import {
  BOARD_HALF_SPAN,
  FELT_TOP_Y,
  getCornerCenterWorld,
  getHomeStairTopY,
  getTrackWorldPos,
  getYardStallWorldPos,
  gridToWorld,
  STABLE_TOP_Y,
  TRACK_TILE_HEIGHT,
  TRACK_TOP_Y,
} from './coords';
import type { MaterialLibrary } from './materials';
import { getTileFaceKey } from './textures';

export interface WarhorseRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  activeRing: THREE.Mesh;
  playableRing: THREE.Mesh;
  shieldDome: THREE.Mesh;
  hitProxy: THREE.Mesh;
  shadowDisc: THREE.Mesh;
}

export interface BoardArenaResult {
  root: THREE.Group;
  crownOrbGroup: THREE.Group;
  crownOrreryRings: THREE.Mesh[];
  orbitalRingsGroup: THREE.Group;
  starsMesh: THREE.InstancedMesh;
  interactables: THREE.Object3D[];
  disposableGeometries: THREE.BufferGeometry[];
  disposableMaterials: THREE.Material[];
}

function createHorseHeadGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.22, 0.0);
  s.bezierCurveTo(-0.29, 0.22, -0.32, 0.56, -0.14, 0.82);
  s.bezierCurveTo(-0.08, 0.9, -0.04, 0.96, 0.02, 1.04);
  s.lineTo(0.08, 0.9);
  s.bezierCurveTo(0.18, 0.85, 0.28, 0.72, 0.36, 0.57);
  s.bezierCurveTo(0.39, 0.51, 0.34, 0.44, 0.27, 0.44);
  s.bezierCurveTo(0.19, 0.44, 0.14, 0.49, 0.09, 0.53);
  s.bezierCurveTo(0.06, 0.42, 0.17, 0.28, 0.22, 0.12);
  s.bezierCurveTo(0.24, 0.05, 0.22, 0.0, 0.2, 0.0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.08);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createManeCrestGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.23, 0.08);
  s.bezierCurveTo(-0.33, 0.28, -0.36, 0.58, -0.18, 0.84);
  s.lineTo(-0.11, 0.78);
  s.bezierCurveTo(-0.26, 0.55, -0.24, 0.28, -0.16, 0.1);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.translate(0, 0, -0.03);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createPedestalGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.35, 0.0),
    new THREE.Vector2(0.36, 0.05),
    new THREE.Vector2(0.31, 0.11),
    new THREE.Vector2(0.29, 0.16),
    new THREE.Vector2(0.22, 0.24),
    new THREE.Vector2(0.25, 0.31),
    new THREE.Vector2(0.22, 0.35),
    new THREE.Vector2(0.0, 0.35),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.computeVertexNormals();
  return geo;
}

export interface SharedPieceGeometries {
  pedestal: THREE.LatheGeometry;
  footRing: THREE.TorusGeometry;
  collarRing: THREE.TorusGeometry;
  horseHead: THREE.ExtrudeGeometry;
  maneCrest: THREE.ExtrudeGeometry;
  chestPlate: THREE.SphereGeometry;
  bridleRing: THREE.TorusGeometry;
  badgeDisc: THREE.CircleGeometry;
  shadowDisc: THREE.CircleGeometry;
  activeRing: THREE.TorusGeometry;
  playableRing: THREE.TorusGeometry;
  shieldDome: THREE.SphereGeometry;
  horseHitProxy: THREE.CylinderGeometry;
  mineSphere: THREE.SphereGeometry;
  mineBand: THREE.TorusGeometry;
  mineSpike: THREE.ConeGeometry;
  mineFuse: THREE.SphereGeometry;
  mineBase: THREE.CylinderGeometry;
  dieCube: THREE.BoxGeometry;
  targetRing: THREE.TorusGeometry;
  targetGem: THREE.OctahedronGeometry;
  dispose: () => void;
}

export function createSharedPieceGeometries(): SharedPieceGeometries {
  const pedestal = createPedestalGeometry();
  const footRing = new THREE.TorusGeometry(0.34, 0.026, 10, 28);
  const collarRing = new THREE.TorusGeometry(0.23, 0.024, 10, 24);
  const horseHead = createHorseHeadGeometry();
  const maneCrest = createManeCrestGeometry();
  const chestPlate = new THREE.SphereGeometry(0.11, 12, 10);
  const bridleRing = new THREE.TorusGeometry(0.036, 0.01, 6, 12);
  const badgeDisc = new THREE.CircleGeometry(0.125, 20);
  const shadowDisc = new THREE.CircleGeometry(0.45, 24);
  const activeRing = new THREE.TorusGeometry(0.43, 0.038, 10, 28);
  const playableRing = new THREE.TorusGeometry(0.49, 0.026, 8, 28);
  const shieldDome = new THREE.SphereGeometry(0.58, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
  // Generous touch/click hit cylinder around each 3D horse for effortless iPad direct tapping
  const horseHitProxy = new THREE.CylinderGeometry(0.48, 0.48, 1.55, 12);

  const mineSphere = new THREE.SphereGeometry(0.24, 18, 14);
  const mineBand = new THREE.TorusGeometry(0.245, 0.028, 8, 20);
  const mineSpike = new THREE.ConeGeometry(0.05, 0.14, 8);
  const mineFuse = new THREE.SphereGeometry(0.065, 12, 10);
  const mineBase = new THREE.CylinderGeometry(0.24, 0.28, 0.06, 16);

  const dieCube = new THREE.BoxGeometry(0.84, 0.84, 0.84);
  const targetRing = new THREE.TorusGeometry(0.43, 0.04, 10, 28);
  const targetGem = new THREE.OctahedronGeometry(0.17, 0);

  const all = [
    pedestal,
    footRing,
    collarRing,
    horseHead,
    maneCrest,
    chestPlate,
    bridleRing,
    badgeDisc,
    shadowDisc,
    activeRing,
    playableRing,
    shieldDome,
    horseHitProxy,
    mineSphere,
    mineBand,
    mineSpike,
    mineFuse,
    mineBase,
    dieCube,
    targetRing,
    targetGem,
  ];

  return {
    pedestal,
    footRing,
    collarRing,
    horseHead,
    maneCrest,
    chestPlate,
    bridleRing,
    badgeDisc,
    shadowDisc,
    activeRing,
    playableRing,
    shieldDome,
    horseHitProxy,
    mineSphere,
    mineBand,
    mineSpike,
    mineFuse,
    mineBase,
    dieCube,
    targetRing,
    targetGem,
    dispose: () => {
      for (const g of all) g.dispose();
    },
  };
}

/**
 * 9-part sculpted Cosmic Warhorse figurine pivoted at bottom-center (y = 0).
 */
export function createWarhorseModel(
  colorHex: string,
  horseNumber: number,
  materials: MaterialLibrary,
  geos: SharedPieceGeometries,
  castShadow: boolean
): WarhorseRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const lacquerMat = materials.teamLacquer[colorHex] ?? materials.teamLacquer['#D93829'];
  const accentMat = materials.teamAccent[colorHex] ?? materials.teamAccent['#D93829'];

  // 1. Turned classical pedestal
  const pedestal = new THREE.Mesh(geos.pedestal, lacquerMat);
  pedestal.castShadow = castShadow;
  pedestal.receiveShadow = true;
  bodyGroup.add(pedestal);

  // 2. Celestial champagne-gold foot ring
  const footRing = new THREE.Mesh(geos.footRing, materials.goldBrushed);
  footRing.rotation.x = Math.PI / 2;
  footRing.position.y = 0.045;
  footRing.castShadow = castShadow;
  bodyGroup.add(footRing);

  // 3. Gold neck collar ring
  const collarRing = new THREE.Mesh(geos.collarRing, materials.goldBright);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.y = 0.34;
  bodyGroup.add(collarRing);

  // 4. Sculpted beveled horse head & neck
  const head = new THREE.Mesh(geos.horseHead, lacquerMat);
  head.position.y = 0.34;
  head.castShadow = castShadow;
  head.receiveShadow = true;
  bodyGroup.add(head);

  // 5. Celestial armor mane crest
  const mane = new THREE.Mesh(geos.maneCrest, materials.goldBrushed);
  mane.position.y = 0.34;
  mane.castShadow = castShadow;
  bodyGroup.add(mane);

  // 6. Sculpted gold chest breastplate + twin bridle cheek rings
  const chest = new THREE.Mesh(geos.chestPlate, materials.goldBright);
  chest.position.set(0, 0.5, 0.2);
  chest.scale.set(0.85, 1.15, 0.55);
  bodyGroup.add(chest);

  const bridleL = new THREE.Mesh(geos.bridleRing, materials.goldBright);
  bridleL.position.set(0.115, 0.85, 0.24);
  bridleL.rotation.y = Math.PI / 2;
  bodyGroup.add(bridleL);

  const bridleR = new THREE.Mesh(geos.bridleRing, materials.goldBright);
  bridleR.position.set(-0.115, 0.85, 0.24);
  bridleR.rotation.y = Math.PI / 2;
  bodyGroup.add(bridleR);

  const basePlate = new THREE.Mesh(geos.collarRing, accentMat);
  basePlate.rotation.x = Math.PI / 2;
  basePlate.position.y = 0.16;
  basePlate.scale.set(1.25, 1.25, 0.85);
  bodyGroup.add(basePlate);

  // 7. Numbered cosmic obsidian medallion on front pedestal
  const badgeMat = materials.horseBadgeMats[horseNumber] ?? materials.horseBadgeMats[1];
  const badge = new THREE.Mesh(geos.badgeDisc, badgeMat);
  badge.position.set(0, 0.21, 0.315);
  badge.rotation.x = -0.22;
  bodyGroup.add(badge);

  // 8. Soft grounded radial contact shadow disc
  const shadowDisc = new THREE.Mesh(geos.shadowDisc, materials.contactShadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.014;
  group.add(shadowDisc);

  // 9a. Active focused horse luminous cyan halo ring
  const activeRing = new THREE.Mesh(geos.activeRing, materials.activeRingMat);
  activeRing.rotation.x = Math.PI / 2;
  activeRing.position.y = 0.045;
  activeRing.visible = false;
  group.add(activeRing);

  // 9b. Playable / directly-tappable horse golden orbital halo ring
  const playableRing = new THREE.Mesh(geos.playableRing, materials.playableRingMat);
  playableRing.rotation.x = Math.PI / 2;
  playableRing.position.y = 0.032;
  playableRing.visible = false;
  group.add(playableRing);

  // 9c. Protective Shield energy dome
  const shieldDome = new THREE.Mesh(geos.shieldDome, materials.shieldAuraMat);
  shieldDome.position.y = 0.15;
  shieldDome.scale.set(1.0, 1.85, 1.0);
  shieldDome.renderOrder = 6;
  shieldDome.visible = false;
  group.add(shieldDome);

  // Fast simplified raycast proxy cylinder
  const hitProxy = new THREE.Mesh(
    geos.horseHitProxy,
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.y = 0.76;
  group.add(hitProxy);

  return { group, bodyGroup, activeRing, playableRing, shieldDome, hitProxy, shadowDisc };
}

/**
 * 6-part sculpted cosmic proximity mine pivoted at y = 0.
 */
export function createNavalMineModel(
  materials: MaterialLibrary,
  geos: SharedPieceGeometries,
  castShadow: boolean
): THREE.Group {
  const g = new THREE.Group();

  const shadow = new THREE.Mesh(geos.shadowDisc, materials.contactShadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  shadow.scale.setScalar(0.85);
  g.add(shadow);

  const base = new THREE.Mesh(geos.mineBase, materials.goldBrushed);
  base.position.y = 0.03;
  base.castShadow = castShadow;
  g.add(base);

  const core = new THREE.Mesh(geos.mineSphere, materials.mineBody);
  core.position.y = 0.27;
  core.castShadow = castShadow;
  g.add(core);

  const band = new THREE.Mesh(geos.mineBand, materials.goldBrushed);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.27;
  g.add(band);

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(geos.mineSpike, materials.goldBright);
    spike.position.set(
      Math.cos(angle) * 0.25,
      0.32,
      Math.sin(angle) * 0.25
    );
    spike.rotation.z = -Math.cos(angle) * 1.1;
    spike.rotation.x = Math.sin(angle) * 1.1;
    g.add(spike);
  }

  const fuse = new THREE.Mesh(geos.mineFuse, materials.mineFuseGlow);
  fuse.position.y = 0.52;
  g.add(fuse);

  return g;
}

/**
 * Sculpted Astral Star-Core Crown Pavilion centerpiece at (0, 0).
 */
function createRoyalCrownPavilion(
  materials: MaterialLibrary,
  disposables: THREE.BufferGeometry[],
  castShadow: boolean
): { group: THREE.Group; crownOrbGroup: THREE.Group; crownOrreryRings: THREE.Mesh[] } {
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const group = new THREE.Group();

  // Tier 1: Octagonal obsidian plinth
  const plinth1 = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.66, 0.74, 0.3, 8)),
    materials.obsidianMarble
  );
  plinth1.position.y = 0.15;
  plinth1.rotation.y = Math.PI / 8;
  plinth1.castShadow = castShadow;
  plinth1.receiveShadow = true;
  group.add(plinth1);

  // Tier 2: Brushed champagne-gold stepped collar
  const plinth2 = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.54, 0.62, 0.2, 8)),
    materials.goldBrushed
  );
  plinth2.position.y = 0.4;
  plinth2.rotation.y = Math.PI / 8;
  plinth2.castShadow = castShadow;
  plinth2.receiveShadow = true;
  group.add(plinth2);

  // Tier 3: Astral violet core dais
  const cushion = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.42, 0.46, 0.08, 16)),
    materials.crimsonVelvet
  );
  cushion.position.y = 0.54;
  group.add(cushion);

  // 4 Corner finials
  const finialGeo = trackGeo(new THREE.SphereGeometry(0.055, 10, 8));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const f = new THREE.Mesh(finialGeo, materials.orbitalRingMat);
    f.position.set(Math.cos(a) * 0.56, 0.52, Math.sin(a) * 0.56);
    group.add(f);
  }

  // Hovering Imperial Astral Crown sculpture
  const crownOrbGroup = new THREE.Group();
  crownOrbGroup.position.y = 0.64;
  group.add(crownOrbGroup);

  const bandPts = [
    new THREE.Vector2(0.25, 0.0),
    new THREE.Vector2(0.29, 0.08),
    new THREE.Vector2(0.33, 0.2),
    new THREE.Vector2(0.28, 0.22),
    new THREE.Vector2(0.23, 0.08),
    new THREE.Vector2(0.21, 0.0),
  ];
  const crownBand = new THREE.Mesh(
    trackGeo(new THREE.LatheGeometry(bandPts, 24)),
    materials.goldBright
  );
  crownBand.castShadow = castShadow;
  crownOrbGroup.add(crownBand);

  const innerDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.24, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    materials.crimsonVelvet
  );
  innerDome.position.y = 0.12;
  crownOrbGroup.add(innerDome);

  const spireGeo = trackGeo(new THREE.ConeGeometry(0.052, 0.2, 6));
  const pearlGeo = trackGeo(new THREE.SphereGeometry(0.036, 10, 8));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spire = new THREE.Mesh(spireGeo, materials.goldBright);
    spire.position.set(Math.cos(a) * 0.29, 0.26, Math.sin(a) * 0.29);
    spire.rotation.z = -Math.cos(a) * 0.22;
    spire.rotation.x = Math.sin(a) * 0.22;
    crownOrbGroup.add(spire);

    const pearl = new THREE.Mesh(pearlGeo, materials.orbitalRingMat);
    pearl.position.set(Math.cos(a) * 0.315, 0.37, Math.sin(a) * 0.315);
    crownOrbGroup.add(pearl);
  }

  // Faceted Star-Core Astral Gem centerpiece
  const starGem = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.15, 0)),
    materials.rubyGem
  );
  starGem.position.y = 0.48;
  crownOrbGroup.add(starGem);

  // Twin rotating celestial astrolabe rings around the Star-Core Gem
  const orreryRingA = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.52, 0.018, 8, 40)),
    materials.orbitalRingMat
  );
  orreryRingA.position.y = 0.48;
  orreryRingA.rotation.x = Math.PI * 0.34;
  crownOrbGroup.add(orreryRingA);

  const orreryRingB = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.62, 0.015, 8, 44)),
    materials.goldBright
  );
  orreryRingB.position.y = 0.48;
  orreryRingB.rotation.x = -Math.PI * 0.28;
  orreryRingB.rotation.z = Math.PI * 0.22;
  crownOrbGroup.add(orreryRingB);

  return { group, crownOrbGroup, crownOrreryRings: [orreryRingA, orreryRingB] };
}

/**
 * Builds the 360-star InstancedMesh cosmic starfield surrounding the floating board.
 */
function createCosmicStarfield(
  disposables: THREE.BufferGeometry[],
  disposableMats: THREE.Material[]
): THREE.InstancedMesh {
  const starCount = 340;
  const starGeo = new THREE.OctahedronGeometry(0.085, 0);
  disposables.push(starGeo);

  const starMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    fog: false,
  });
  disposableMats.push(starMat);

  const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
  stars.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const palette = [0xe2ecff, 0x93c5fd, 0xfde68a, 0xc4b5fd, 0xffffff];

  // Deterministic pseudo-random generator for stable serene constellations
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    const radius = 23 + rand() * 24;
    const x = radius * Math.sin(phi) * Math.cos(theta);
    const y = radius * Math.cos(phi) * 0.68 - 2.0;
    const z = radius * Math.sin(phi) * Math.sin(theta);

    const scale = 0.45 + rand() * 1.45;
    dummy.position.set(x, y, z);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    stars.setMatrixAt(i, dummy.matrix);

    color.setHex(palette[Math.floor(rand() * palette.length)]);
    color.multiplyScalar(0.65 + rand() * 0.35);
    stars.setColorAt(i, color);
  }
  stars.instanceMatrix.needsUpdate = true;
  if (stars.instanceColor) stars.instanceColor.needsUpdate = true;

  return stars;
}

/**
 * Builds the entire Cosmic Minimalist 3D Cờ Cá Ngựa Arena:
 * - 340-star deep-space constellation backdrop + twin floating celestial orbital rings
 * - Sleek brushed-titanium obsidian chassis with champagne-gold hairline trim
 * - Deep indigo-violet nebula star-chart playing bed
 * - 40 beveled cosmic slate track tiles + 16 physically ascending Victory Stairways
 * - Central Astral Crown Pavilion with rotating astrolabe orrery rings
 */
export function createBoardArena(
  materials: MaterialLibrary,
  castShadow: boolean
): BoardArenaResult {
  const root = new THREE.Group();
  const interactables: THREE.Object3D[] = [];
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeometries.push(g);
    return g;
  };

  // 0. Deep-space starfield shell
  const starsMesh = createCosmicStarfield(disposableGeometries, disposableMaterials);
  root.add(starsMesh);

  // 1. Floating Obsidian Cosmic Dais + Twin Celestial Orbital Gyroscope Rings
  const abyssDais = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(10.8, 11.4, 0.22, 64)),
    materials.mahoganyTable
  );
  abyssDais.position.y = -0.72;
  abyssDais.receiveShadow = true;
  root.add(abyssDais);

  const orbitalRingsGroup = new THREE.Group();
  orbitalRingsGroup.position.y = -0.62;
  root.add(orbitalRingsGroup);

  // Inner luminous cyan orbital track
  const innerOrbit = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(9.9, 0.032, 10, 96)),
    materials.orbitalRingMat
  );
  innerOrbit.rotation.x = Math.PI / 2;
  orbitalRingsGroup.add(innerOrbit);

  // Outer champagne-gold celestial astrolabe ring
  const outerOrbit = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(11.35, 0.042, 10, 96)),
    materials.goldBrushed
  );
  outerOrbit.rotation.x = Math.PI / 2;
  orbitalRingsGroup.add(outerOrbit);

  // 12 subtle zodiac-like golden orbital ticks around outer ring
  const tickGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.03, 0.07));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tick = new THREE.Mesh(tickGeo, i % 3 === 0 ? materials.orbitalRingMat : materials.goldBright);
    tick.position.set(Math.cos(a) * 11.35, 0.02, Math.sin(a) * 11.35);
    tick.rotation.y = -a;
    orbitalRingsGroup.add(tick);
  }

  // Subtle tilted distant halo ring for spatial depth
  const tiltedOrbit = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(13.2, 0.022, 8, 96)),
    materials.goldBrushed
  );
  tiltedOrbit.rotation.x = Math.PI / 2 + 0.14;
  tiltedOrbit.rotation.y = 0.25;
  orbitalRingsGroup.add(tiltedOrbit);

  // 2. Sleek Brushed Cosmic Titanium Board Chassis
  const boardSpan = BOARD_HALF_SPAN * 2 + 1.35;
  const outerPlinth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(boardSpan + 0.52, 0.36, boardSpan + 0.52)),
    materials.mahoganyFrame
  );
  outerPlinth.position.y = -0.39;
  outerPlinth.castShadow = castShadow;
  outerPlinth.receiveShadow = true;
  root.add(outerPlinth);

  const mainFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(boardSpan, 0.32, boardSpan)),
    materials.mahoganyFrame
  );
  mainFrame.position.y = -0.17;
  mainFrame.castShadow = castShadow;
  mainFrame.receiveShadow = true;
  root.add(mainFrame);

  // Minimalist perimeter titanium rails
  const railSpan = BOARD_HALF_SPAN * 2 + 0.5;
  const railThick = 0.44;
  const railHeight = 0.22;
  const railGeoX = trackGeo(new THREE.BoxGeometry(railSpan + railThick * 2, railHeight, railThick));
  const railGeoZ = trackGeo(new THREE.BoxGeometry(railThick, railHeight, railSpan));
  const halfRail = railSpan / 2 + railThick / 2;

  const railSpecs: [THREE.BufferGeometry, number, number][] = [
    [railGeoX, 0, -halfRail],
    [railGeoX, 0, halfRail],
    [railGeoZ, -halfRail, 0],
    [railGeoZ, halfRail, 0],
  ];
  for (const [geo, rx, rz] of railSpecs) {
    const rail = new THREE.Mesh(geo, materials.mahoganyFrame);
    rail.position.set(rx, 0.08, rz);
    rail.castShadow = castShadow;
    rail.receiveShadow = true;
    root.add(rail);
  }

  // Hairline champagne-gold inner rail trim strips
  const trimLen = railSpan + 0.06;
  const trimGeoX = trackGeo(new THREE.BoxGeometry(trimLen, 0.035, 0.055));
  const trimGeoZ = trackGeo(new THREE.BoxGeometry(0.055, 0.035, trimLen));
  const trimHalf = railSpan / 2 + 0.02;
  const trimSpecs: [THREE.BufferGeometry, number, number][] = [
    [trimGeoX, 0, -trimHalf],
    [trimGeoX, 0, trimHalf],
    [trimGeoZ, -trimHalf, 0],
    [trimGeoZ, trimHalf, 0],
  ];
  for (const [geo, tx, tz] of trimSpecs) {
    const t = new THREE.Mesh(geo, materials.goldBrushed);
    t.position.set(tx, 0.2, tz);
    root.add(t);
  }

  // 4 Minimalist Corner Champagne Caps with cyan starlight pips
  const cornerCapGeo = trackGeo(new THREE.BoxGeometry(0.58, 0.25, 0.58));
  const cornerPipGeo = trackGeo(new THREE.OctahedronGeometry(0.075, 0));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cap = new THREE.Mesh(cornerCapGeo, materials.goldBrushed);
      cap.position.set(sx * halfRail, 0.09, sz * halfRail);
      cap.castShadow = castShadow;
      root.add(cap);

      const pip = new THREE.Mesh(cornerPipGeo, materials.orbitalRingMat);
      pip.position.set(sx * halfRail, 0.25, sz * halfRail);
      root.add(pip);
    }
  }

  // 3. Deep Nebula Star-Chart Playing Surface
  const feltBed = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(railSpan + 0.04, railSpan + 0.04)),
    materials.emeraldFelt
  );
  feltBed.rotation.x = -Math.PI / 2;
  feltBed.position.y = FELT_TOP_Y;
  feltBed.receiveShadow = true;
  root.add(feltBed);

  // 4. 40 Elevated 3D Beveled Cosmic Obsidian Track Tiles
  const tileBoxGeo = trackGeo(new THREE.BoxGeometry(0.95, TRACK_TILE_HEIGHT, 0.95));
  const tileTopGeo = trackGeo(new THREE.PlaneGeometry(0.89, 0.89));
  const proxyGeo = trackGeo(new THREE.BoxGeometry(0.98, 0.42, 0.98));
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  disposableMaterials.push(proxyMat);
  const accentStarGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.022, 6));

  for (const tile of TRACK_TILES) {
    const pos = getTrackWorldPos(tile.index);
    const slab = new THREE.Mesh(tileBoxGeo, materials.tileSide);
    slab.position.set(pos.x, FELT_TOP_Y + TRACK_TILE_HEIGHT / 2, pos.z);
    slab.castShadow = castShadow;
    slab.receiveShadow = true;
    root.add(slab);

    const faceKey = getTileFaceKey(tile.type, tile.ownerCorner);
    const topMat = materials.tileTops[faceKey] ?? materials.tileTops.normal;
    const topPlate = new THREE.Mesh(tileTopGeo, topMat);
    topPlate.rotation.x = -Math.PI / 2;
    topPlate.position.set(pos.x, TRACK_TOP_Y + 0.004, pos.z);
    topPlate.receiveShadow = true;
    root.add(topPlate);

    if (tile.type !== 'normal') {
      const pip = new THREE.Mesh(accentStarGeo, materials.orbitalRingMat);
      pip.position.set(pos.x + 0.34, TRACK_TOP_Y + 0.014, pos.z - 0.34);
      root.add(pip);
    }

    const proxy = new THREE.Mesh(proxyGeo, proxyMat);
    proxy.position.set(pos.x, TRACK_TOP_Y + 0.16, pos.z);
    proxy.userData = { kind: 'track', trackIndex: tile.index };
    root.add(proxy);
    interactables.push(proxy);
  }

  // 5. 16 Physically Ascending Victory Stairways (slot 1..4 per corner)
  const stairTopGeo = trackGeo(new THREE.PlaneGeometry(0.88, 0.88));
  const stairTrimGeo = trackGeo(new THREE.BoxGeometry(0.96, 0.026, 0.96));

  for (let corner = 0; corner < 4; corner++) {
    const stairs = HOME_STAIR_COORDS[corner];
    for (const s of stairs) {
      const topY = getHomeStairTopY(s.slot);
      const pos = gridToWorld(s.row, s.col, topY);
      const height = topY - FELT_TOP_Y;

      const stepGeo = trackGeo(new THREE.BoxGeometry(0.94, height, 0.94));
      const step = new THREE.Mesh(stepGeo, materials.tileSide);
      step.position.set(pos.x, FELT_TOP_Y + height / 2, pos.z);
      step.castShadow = castShadow;
      step.receiveShadow = true;
      root.add(step);

      const lip = new THREE.Mesh(stairTrimGeo, materials.goldBrushed);
      lip.position.set(pos.x, topY - 0.013, pos.z);
      root.add(lip);

      const faceMat = materials.tileTops[`home_${corner}_${s.slot}`] ?? materials.tileTops.normal;
      const top = new THREE.Mesh(stairTopGeo, faceMat);
      top.rotation.x = -Math.PI / 2;
      top.position.set(pos.x, topY + 0.005, pos.z);
      top.receiveShadow = true;
      root.add(top);

      const proxy = new THREE.Mesh(proxyGeo, proxyMat);
      proxy.position.set(pos.x, topY + 0.16, pos.z);
      proxy.userData = { kind: 'home', corner, slot: s.slot };
      root.add(proxy);
      interactables.push(proxy);
    }
  }

  // 6. Four Cosmic Corner Launch Pads (Stables)
  const stableSize = 3.84;
  const stableBaseGeo = trackGeo(new THREE.BoxGeometry(stableSize, 0.14, stableSize));
  const stableMatGeo = trackGeo(new THREE.PlaneGeometry(stableSize - 0.3, stableSize - 0.3));
  const stableBorderXGeo = trackGeo(new THREE.BoxGeometry(stableSize, 0.04, 0.075));
  const stableBorderZGeo = trackGeo(new THREE.BoxGeometry(0.075, 0.04, stableSize));
  const stallRingGeo = trackGeo(new THREE.TorusGeometry(0.44, 0.025, 8, 28));
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.075, 0.3, 12));
  const postOrbGeo = trackGeo(new THREE.SphereGeometry(0.095, 14, 10));
  const cornerHex = ['#D93829', '#D97706', '#2563EB', '#9333EA'];

  for (let corner = 0; corner < 4; corner++) {
    const center = getCornerCenterWorld(corner);
    const base = new THREE.Mesh(stableBaseGeo, materials.mahoganyFrame);
    base.position.set(center.x, FELT_TOP_Y + 0.07, center.z);
    base.castShadow = castShadow;
    base.receiveShadow = true;
    root.add(base);

    const paddockMat = new THREE.Mesh(stableMatGeo, materials.stableMats[corner]);
    paddockMat.rotation.x = -Math.PI / 2;
    paddockMat.position.set(center.x, STABLE_TOP_Y + 0.004, center.z);
    paddockMat.receiveShadow = true;
    root.add(paddockMat);

    const halfS = stableSize / 2 - 0.04;
    for (const sz of [-halfS, halfS]) {
      const bx = new THREE.Mesh(stableBorderXGeo, materials.goldBrushed);
      bx.position.set(center.x, STABLE_TOP_Y + 0.018, center.z + sz);
      root.add(bx);
    }
    for (const sx of [-halfS, halfS]) {
      const bz = new THREE.Mesh(stableBorderZGeo, materials.goldBrushed);
      bz.position.set(center.x + sx, STABLE_TOP_Y + 0.018, center.z);
      root.add(bz);
    }

    for (let h = 0; h < 4; h++) {
      const stallPos = getYardStallWorldPos(corner, h);
      const ring = new THREE.Mesh(stallRingGeo, materials.goldBrushed);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(stallPos.x, STABLE_TOP_Y + 0.015, stallPos.z);
      root.add(ring);
    }

    const teamMat = materials.teamLacquer[cornerHex[corner]];
    const postHalf = stableSize / 2 - 0.14;
    for (const sx of [-postHalf, postHalf]) {
      for (const sz of [-postHalf, postHalf]) {
        const post = new THREE.Mesh(postGeo, materials.goldBrushed);
        post.position.set(center.x + sx, STABLE_TOP_Y + 0.15, center.z + sz);
        post.castShadow = castShadow;
        root.add(post);

        const orb = new THREE.Mesh(postOrbGeo, teamMat);
        orb.position.set(center.x + sx, STABLE_TOP_Y + 0.34, center.z + sz);
        orb.castShadow = castShadow;
        root.add(orb);
      }
    }
  }

  // 7. Central Astral Crown Pavilion at (0, 0)
  const { group: crownGroup, crownOrbGroup, crownOrreryRings } = createRoyalCrownPavilion(
    materials,
    disposableGeometries,
    castShadow
  );
  crownGroup.position.set(0, FELT_TOP_Y, 0);
  root.add(crownGroup);

  return {
    root,
    crownOrbGroup,
    crownOrreryRings,
    orbitalRingsGroup,
    starsMesh,
    interactables,
    disposableGeometries,
    disposableMaterials,
  };
}
