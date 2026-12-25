import * as THREE from 'three';
import type { DieValue } from '../game/types';
import type { TextureBundle } from './textures';

export interface MaterialLibrary {
  mahoganyFrame: THREE.MeshStandardMaterial;
  mahoganyTable: THREE.MeshStandardMaterial;
  emeraldFelt: THREE.MeshStandardMaterial;
  goldBrushed: THREE.MeshPhysicalMaterial;
  goldBright: THREE.MeshPhysicalMaterial;
  orbitalRingMat: THREE.MeshStandardMaterial;
  obsidianMarble: THREE.MeshStandardMaterial;
  crimsonVelvet: THREE.MeshStandardMaterial;
  rubyGem: THREE.MeshPhysicalMaterial;
  mineBody: THREE.MeshStandardMaterial;
  mineFuseGlow: THREE.MeshStandardMaterial;
  tileSide: THREE.MeshStandardMaterial;
  tileTops: Record<string, THREE.MeshStandardMaterial>;
  stableMats: THREE.MeshStandardMaterial[];
  teamLacquer: Record<string, THREE.MeshPhysicalMaterial>;
  teamAccent: Record<string, THREE.MeshStandardMaterial>;
  dieMaterials: THREE.MeshPhysicalMaterial[];
  horseBadgeMats: Record<number, THREE.MeshBasicMaterial>;
  contactShadowMat: THREE.MeshBasicMaterial;
  shieldAuraMat: THREE.MeshStandardMaterial;
  targetGoldMat: THREE.MeshStandardMaterial;
  targetKickMat: THREE.MeshStandardMaterial;
  targetHomeMat: THREE.MeshStandardMaterial;
  targetTurboMat: THREE.MeshStandardMaterial;
  targetMineMat: THREE.MeshStandardMaterial;
  activeRingMat: THREE.MeshStandardMaterial;
  playableRingMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

const TEAM_COLORS = ['#D93829', '#D97706', '#2563EB', '#9333EA'];
// Vibrant cosmic enamel shades mapped to each team hex key
const COSMIC_HORSE_PALETTE: Record<string, string> = {
  '#D93829': '#f43f5e', // Supernova Coral-Ruby
  '#D97706': '#f5b82e', // Solar Amber-Gold
  '#2563EB': '#38bdf8', // Nebula Star-Blue
  '#9333EA': '#c084fc', // Quasar Violet
};
const STABLE_TINTS = ['#26101b', '#261e0e', '#0d1e38', '#1e1136'];

export function createMaterialLibrary(
  textures: TextureBundle,
  isSoftwareGl: boolean
): MaterialLibrary {
  const disposables: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  // Brushed Cosmic Titanium / Obsidian Chassis
  const mahoganyFrame = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.chassisColor,
      bumpMap: textures.chassisBump,
      bumpScale: 0.025,
      roughness: 0.36,
      metalness: 0.45,
    })
  );

  // Subtle translucent-look cosmic abyss platform under the board
  const mahoganyTable = track(
    new THREE.MeshStandardMaterial({
      color: 0x060a18,
      roughness: 0.78,
      metalness: 0.15,
    })
  );

  // Deep Nebula Star-Chart Playing Bed
  const emeraldFelt = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.cosmosBedColor,
      bumpMap: textures.cosmosBedBump,
      bumpScale: 0.015,
      roughness: 0.86,
      metalness: 0.08,
    })
  );

  // Celestial Champagne Platinum-Gold
  const goldBrushed = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdcc796,
      metalness: 0.92,
      roughness: 0.22,
      anisotropy: isSoftwareGl ? 0 : 0.7,
      clearcoat: 0.4,
      clearcoatRoughness: 0.16,
    })
  );

  const goldBright = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf6e6b8,
      metalness: 0.95,
      roughness: 0.14,
      clearcoat: 0.65,
      clearcoatRoughness: 0.08,
    })
  );

  const orbitalRingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.8,
    })
  );

  const obsidianMarble = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f1529,
      roughness: 0.22,
      metalness: 0.35,
    })
  );

  const crimsonVelvet = track(
    new THREE.MeshStandardMaterial({
      color: 0x311859,
      roughness: 0.85,
      metalness: 0.12,
    })
  );

  // Star-Core Astral Gem
  const rubyGem = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.95,
      roughness: 0.06,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      ior: 1.85,
    })
  );

  const mineBody = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2438,
      roughness: 0.35,
      metalness: 0.82,
    })
  );

  const mineFuseGlow = track(
    new THREE.MeshStandardMaterial({
      color: 0xfb7185,
      emissive: 0xf43f5e,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.1,
    })
  );

  const tileSide = track(
    new THREE.MeshStandardMaterial({
      color: 0x1f2a4a,
      bumpMap: textures.slateBump,
      bumpScale: 0.015,
      roughness: 0.42,
      metalness: 0.32,
    })
  );

  const tileTops: Record<string, THREE.MeshStandardMaterial> = {};
  for (const [key, tex] of Object.entries(textures.tileFaces)) {
    tileTops[key] = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex,
        bumpMap: textures.slateBump,
        bumpScale: 0.008,
        roughness: 0.32,
        metalness: 0.14,
      })
    );
  }

  const stableMats = STABLE_TINTS.map((hex) =>
    track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        bumpMap: textures.cosmosBedBump,
        bumpScale: 0.014,
        roughness: 0.84,
        metalness: 0.12,
      })
    )
  );

  const teamLacquer: Record<string, THREE.MeshPhysicalMaterial> = {};
  const teamAccent: Record<string, THREE.MeshStandardMaterial> = {};
  for (const hex of TEAM_COLORS) {
    const cosmicHex = COSMIC_HORSE_PALETTE[hex] ?? hex;
    teamLacquer[hex] = track(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(cosmicHex),
        roughness: 0.18,
        metalness: 0.28,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        sheen: 0.25,
      })
    );
    teamAccent[hex] = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(cosmicHex).multiplyScalar(0.5),
        roughness: 0.5,
        metalness: 0.35,
      })
    );
  }

  // BoxGeometry face order: +X(3), -X(4), +Y(1), -Y(6), +Z(2), -Z(5)
  const dieFaceOrder: DieValue[] = [3, 4, 1, 6, 2, 5];
  const dieMaterials = dieFaceOrder.map((faceVal) =>
    track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: textures.dieFaces[faceVal],
        roughness: 0.16,
        metalness: 0.04,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
      })
    )
  );

  const horseBadgeMats: Record<number, THREE.MeshBasicMaterial> = {};
  for (const num of [1, 2, 3, 4]) {
    horseBadgeMats[num] = track(
      new THREE.MeshBasicMaterial({
        map: textures.horseBadges[num],
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
  }

  const contactShadowMat = track(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    })
  );

  const shieldAuraMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.34,
      roughness: 0.1,
      metalness: 0.1,
      depthWrite: false,
    })
  );

  const makeTargetMat = (color: number, emissive: number) =>
    track(
      new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: 1.3,
        roughness: 0.18,
        metalness: 0.5,
        transparent: true,
        opacity: 0.94,
      })
    );

  const targetGoldMat = makeTargetMat(0x7dd3fc, 0x0284c7);
  const targetKickMat = makeTargetMat(0xfb7185, 0xe11d48);
  const targetHomeMat = makeTargetMat(0xfde047, 0xd97706);
  const targetTurboMat = makeTargetMat(0x5eead4, 0x0d9488);
  const targetMineMat = makeTargetMat(0xf43f5e, 0xbe123c);

  const activeRingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.65,
    })
  );

  const playableRingMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.28,
      metalness: 0.6,
      transparent: true,
      opacity: 0.82,
    })
  );

  return {
    mahoganyFrame,
    mahoganyTable,
    emeraldFelt,
    goldBrushed,
    goldBright,
    orbitalRingMat,
    obsidianMarble,
    crimsonVelvet,
    rubyGem,
    mineBody,
    mineFuseGlow,
    tileSide,
    tileTops,
    stableMats,
    teamLacquer,
    teamAccent,
    dieMaterials,
    horseBadgeMats,
    contactShadowMat,
    shieldAuraMat,
    targetGoldMat,
    targetKickMat,
    targetHomeMat,
    targetTurboMat,
    targetMineMat,
    activeRingMat,
    playableRingMat,
    dispose: () => {
      for (const m of disposables) m.dispose();
    },
  };
}
