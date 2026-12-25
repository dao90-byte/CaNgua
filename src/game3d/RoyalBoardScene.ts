import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { getGlobalTrackIndex, getLegalHorseMoves } from '../game/engine';
import type { DieValue, GameState, LegalHorseMove } from '../game/types';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  getDieFaceEuler,
  getHeadingTowardCenter,
  getHomeStairWorldPos,
  getStackOffset,
  getTrackHeadingYaw,
  getTrackWorldPos,
  getYardStallWorldPos,
  sampleHopArc,
  TRACK_TOP_Y,
  type Vec3Tuple,
} from './coords';
import { createMaterialLibrary, type MaterialLibrary } from './materials';
import {
  createBoardArena,
  createNavalMineModel,
  createSharedPieceGeometries,
  createWarhorseModel,
  type SharedPieceGeometries,
  type WarhorseRig,
} from './models';
import { createTextureBundle, type TextureBundle } from './textures';

export interface SpatialAnchor {
  id: string;
  kind: 'move' | 'horse';
  moveId?: string;
  horseId?: number;
  label: string;
  sublabel?: string;
  tone: 'cyan' | 'gold' | 'rose' | 'teal' | 'violet';
  worldPos: Vec3Tuple;
}

export interface Board3DCallbacks {
  onSelectHorse: (horseId: number) => void;
  onExecuteMove: (moveId: string) => void;
  onPlaceMine: (trackIndex: number) => void;
  onSpatialAnchorsChange?: (anchors: SpatialAnchor[]) => void;
}

interface HorseAnim {
  rig: WarhorseRig;
  playerId: number;
  horseId: number;
  colorHex: string;
  from: Vec3Tuple;
  to: Vec3Tuple;
  progress: number;
  duration: number;
  arcHeight: number;
  targetYaw: number;
  currentYaw: number;
  initialized: boolean;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

// Module-scope reusable math helpers (Zero GC inside render loop)
const _mouse = new THREE.Vector2();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _dieQuat1 = new THREE.Quaternion();
const _dieQuat2 = new THREE.Quaternion();
const _dieEuler = new THREE.Euler();
const _projVec = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function shortestAngleDelta(from: number, to: number): number {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Picks the highest-value move when tapping an already-focused 3D horse directly:
 * Home Finish > Kick opponent > Merge 2 dice > Turbo > Largest step count.
 */
export function pickBestMoveForHorse(moves: LegalHorseMove[]): LegalHorseMove {
  return [...moves].sort((a, b) => {
    const score = (m: LegalHorseMove) =>
      (m.toStatus === 'home' ? 1000 : 0) +
      (m.willKick.length > 0 ? 500 : 0) +
      (m.landingTileType === 'turbo' ? 180 : 0) +
      (m.diceUse === 'merge' ? 120 : 0) +
      m.steps * 10;
    return score(b) - score(a);
  })[0];
}

export class RoyalBoardScene {
  private container: HTMLElement;
  private callbacks: Board3DCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private raycaster = new THREE.Raycaster();
  private startTimeMs = performance.now();
  private lastTickMs = performance.now();

  private textures: TextureBundle;
  private materials: MaterialLibrary;
  private pieceGeos: SharedPieceGeometries;
  private arenaDisposables: THREE.BufferGeometry[] = [];
  private arenaDisposableMats: THREE.Material[] = [];
  private envTexture: THREE.Texture;

  private crownOrbGroup: THREE.Group;
  private crownOrreryRings: THREE.Mesh[];
  private orbitalRingsGroup: THREE.Group;
  private starsMesh: THREE.InstancedMesh;
  private boardInteractables: THREE.Object3D[] = [];
  private horses = new Map<string, HorseAnim>();
  private horseHitProxies: THREE.Object3D[] = [];

  private minesGroup = new THREE.Group();
  private beaconsGroup = new THREE.Group();
  private sparksGroup = new THREE.Group();
  private activeSparks: SparkParticle[] = [];
  private sparkGeo = new THREE.OctahedronGeometry(0.075, 0);

  // Twin physical 3D starlight-pearl dice floating beside the arena
  private dieMesh1: THREE.Mesh;
  private dieMesh2: THREE.Mesh;
  private die1Spin = 0;
  private die2Spin = 0;
  private die1Val: DieValue = 6;
  private die2Val: DieValue = 1;

  // Camera transition & juice state
  private cameraPreset: CameraPresetId = 'hero';
  private cameraTransitionActive = false;
  private titleShowcaseMode = true;
  private trauma = 0;

  // State snapshot & 3D-projected floating spatial pills
  private currentState: GameState | null = null;
  private legalMoves: LegalHorseMove[] = [];
  private effectiveHorseId: number | null = null;
  private spatialAnchors: SpatialAnchor[] = [];
  private anchorElements = new Map<string, HTMLElement>();

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastPointerMove = 0;
  private pointerDownPos = { x: 0, y: 0 };

  constructor(container: HTMLElement, callbacks: Board3DCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    // 1. Modern WebGLRenderer with ACESFilmic + SRGB + Software-WebGL guard
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 2. Deep-Space Cosmic Scene & RoomEnvironment IBL
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040712);
    this.scene.fog = new THREE.FogExp2(0x040712, 0.011);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.68;
    pmremGenerator.dispose();

    // 3. Camera & Touch-Friendly OrbitControls
    const preset = CAMERA_PRESETS.hero;
    const aspect = width / height;
    const responsiveFov = aspect < 0.7 ? 62 : aspect < 0.95 ? 54 : preset.fov;
    this.camera = new THREE.PerspectiveCamera(responsiveFov, aspect, 0.2, 140);
    this.camera.position.set(preset.position.x, preset.position.y, preset.position.z);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(preset.target.x, preset.target.y, preset.target.z);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.minDistance = 7.5;
    this.controls.maxDistance = 24.5;
    this.controls.minPolarAngle = 0.14;
    this.controls.maxPolarAngle = Math.PI * 0.43;
    this.controls.addEventListener('start', () => {
      this.cameraTransitionActive = false;
    });
    this.controls.update();

    // 4. Celestial 3-Point Cool Starlight / Violet Rim / Warm Champagne Key Rig
    const hemi = new THREE.HemisphereLight(0x9ec5ff, 0x0a0d24, 0.8);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xf6f1ff, 1.55);
    keyLight.position.set(8.5, 16.5, 9.5);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 38;
      const d = 10.5;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8b5cf6, 0.95);
    rimLight.position.set(-10, 9.5, -11);
    this.scene.add(rimLight);

    // Astral cyan-blue glow on the central Star-Core Crown Pavilion
    const crownGlow = new THREE.PointLight(0x7dd3fc, 1.8, 9.5, 1.6);
    crownGlow.position.set(0, 2.35, 0);
    this.scene.add(crownGlow);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xe0f2fe, 1.65, 8, 3);
      softbox.position.set(-5, 9, 5);
      softbox.lookAt(0, 0, 0);
      this.scene.add(softbox);
    }

    // 5. Textures, Cosmic Materials & 3D Board Arena
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createTextureBundle(maxAniso);
    this.materials = createMaterialLibrary(this.textures, this.isSoftwareGl);
    this.pieceGeos = createSharedPieceGeometries();

    const arena = createBoardArena(this.materials, !this.isSoftwareGl);
    this.scene.add(arena.root);
    this.crownOrbGroup = arena.crownOrbGroup;
    this.crownOrreryRings = arena.crownOrreryRings;
    this.orbitalRingsGroup = arena.orbitalRingsGroup;
    this.starsMesh = arena.starsMesh;
    this.boardInteractables = arena.interactables;
    this.arenaDisposables = arena.disposableGeometries;
    this.arenaDisposableMats = arena.disposableMaterials;

    this.scene.add(this.minesGroup);
    this.scene.add(this.beaconsGroup);
    this.scene.add(this.sparksGroup);

    // 6. Twin Physical 3D Starlight-Pearl Dice resting on the right dais
    this.dieMesh1 = new THREE.Mesh(this.pieceGeos.dieCube, this.materials.dieMaterials);
    this.dieMesh1.position.set(7.35, -0.2, 0.65);
    this.dieMesh1.castShadow = !this.isSoftwareGl;
    this.dieMesh1.receiveShadow = true;
    this.scene.add(this.dieMesh1);

    this.dieMesh2 = new THREE.Mesh(this.pieceGeos.dieCube, this.materials.dieMaterials);
    this.dieMesh2.position.set(7.65, -0.2, 1.95);
    this.dieMesh2.castShadow = !this.isSoftwareGl;
    this.dieMesh2.receiveShadow = true;
    this.scene.add(this.dieMesh2);

    for (const dMesh of [this.dieMesh1, this.dieMesh2]) {
      const sh = new THREE.Mesh(this.pieceGeos.shadowDisc, this.materials.contactShadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(dMesh.position.x, -0.605, dMesh.position.z);
      sh.scale.setScalar(1.45);
      this.scene.add(sh);
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.tick();
  }

  public updateCallbacks(callbacks: Board3DCallbacks): void {
    this.callbacks = callbacks;
  }

  public registerAnchorElement(id: string, el: HTMLElement | null): void {
    if (el) {
      this.anchorElements.set(id, el);
    } else {
      this.anchorElements.delete(id);
    }
  }

  public triggerImpactShake(intensity = 0.55): void {
    this.trauma = Math.min(1, this.trauma + intensity);
  }

  public setCameraPreset(presetId: CameraPresetId): void {
    this.cameraPreset = presetId;
    this.cameraTransitionActive = true;
  }

  public syncState(state: GameState): void {
    const prevState = this.currentState;
    this.currentState = state;
    this.titleShowcaseMode = state.screen === 'title';

    if (prevState?.screen === 'title' && state.screen === 'playing') {
      this.cameraPreset = 'hero';
      this.cameraTransitionActive = true;
    }

    // Sync physical 3D dice faces & trigger spin when dice values change
    if (state.selectedDie1 !== null && state.selectedDie1 !== this.die1Val) {
      this.die1Val = state.selectedDie1;
      this.die1Spin = 1.0;
    } else if (state.selectedDie1 !== null && prevState?.selectedDie1 === null) {
      this.die1Val = state.selectedDie1;
      this.die1Spin = 1.0;
    }
    if (state.selectedDie2 !== null && state.selectedDie2 !== this.die2Val) {
      this.die2Val = state.selectedDie2;
      this.die2Spin = 1.0;
    } else if (state.selectedDie2 !== null && prevState?.selectedDie2 === null) {
      this.die2Val = state.selectedDie2;
      this.die2Spin = 1.0;
    }

    // Compute legal moves & focused horse
    this.legalMoves = getLegalHorseMoves(state);
    if (this.legalMoves.length === 0) {
      this.effectiveHorseId = null;
    } else if (
      state.selectedHorseId !== null &&
      this.legalMoves.some((m) => m.horseId === state.selectedHorseId)
    ) {
      this.effectiveHorseId = state.selectedHorseId;
    } else {
      // Prefer focusing a track horse first so its landing beacons shine right away
      const firstTrackMove = this.legalMoves.find((m) => m.action !== 'spawn');
      this.effectiveHorseId = firstTrackMove ? firstTrackMove.horseId : this.legalMoves[0].horseId;
    }

    this.syncHorses(state);
    this.syncMines(state);
    this.syncTargetBeacons(state);
    this.syncSpatialAnchors(state);
  }

  private syncHorses(state: GameState): void {
    const activePlayer = state.players[state.currentPlayerIndex];
    const playableHorseIds = new Set(
      state.screen === 'playing' && state.phase === 'choose_action'
        ? this.legalMoves.map((m) => m.horseId)
        : []
    );

    // Group track horses to compute crisp non-overlapping stack offsets
    const trackStacks = new Map<number, string[]>();
    for (const p of state.players) {
      for (const h of p.horses) {
        const gIdx = getGlobalTrackIndex(p, h);
        if (gIdx !== null) {
          const list = trackStacks.get(gIdx) ?? [];
          list.push(`${p.id}-${h.id}`);
          trackStacks.set(gIdx, list);
        }
      }
    }

    const neededKeys = new Set<string>();
    this.horseHitProxies = [];

    for (const p of state.players) {
      for (const h of p.horses) {
        const key = `${p.id}-${h.id}`;
        neededKeys.add(key);

        let entry = this.horses.get(key);
        if (!entry || entry.colorHex !== p.color) {
          if (entry) {
            this.scene.remove(entry.rig.group);
          }
          const rig = createWarhorseModel(
            p.color,
            h.id + 1,
            this.materials,
            this.pieceGeos,
            !this.isSoftwareGl
          );
          rig.hitProxy.userData = { kind: 'horse', playerId: p.id, horseId: h.id };
          this.scene.add(rig.group);
          entry = {
            rig,
            playerId: p.id,
            horseId: h.id,
            colorHex: p.color,
            from: { x: 0, y: 0, z: 0 },
            to: { x: 0, y: 0, z: 0 },
            progress: 1,
            duration: 0.45,
            arcHeight: 1.0,
            targetYaw: 0,
            currentYaw: 0,
            initialized: false,
          };
          this.horses.set(key, entry);
        }

        this.horseHitProxies.push(entry.rig.hitProxy);

        let targetPos: Vec3Tuple;
        let targetYaw: number;

        if (h.status === 'yard') {
          targetPos = getYardStallWorldPos(p.corner, h.id);
          targetYaw = getHeadingTowardCenter(targetPos);
        } else if (h.status === 'home') {
          targetPos = getHomeStairWorldPos(p.corner, Math.max(1, Math.min(4, h.progress)));
          targetYaw = getHeadingTowardCenter(targetPos);
        } else {
          const gIdx = getGlobalTrackIndex(p, h) ?? p.startTile;
          const basePos = getTrackWorldPos(gIdx);
          const stack = trackStacks.get(gIdx) ?? [key];
          const stackIdx = Math.max(0, stack.indexOf(key));
          const { dx, dz } = getStackOffset(stackIdx, stack.length);
          targetPos = { x: basePos.x + dx, y: basePos.y, z: basePos.z + dz };
          targetYaw = getTrackHeadingYaw(gIdx);
        }

        if (!entry.initialized) {
          entry.from = { ...targetPos };
          entry.to = { ...targetPos };
          entry.currentYaw = targetYaw;
          entry.targetYaw = targetYaw;
          entry.rig.group.position.set(targetPos.x, targetPos.y, targetPos.z);
          entry.rig.bodyGroup.rotation.y = targetYaw;
          entry.initialized = true;
        } else {
          const dist = Math.hypot(targetPos.x - entry.to.x, targetPos.z - entry.to.z);
          if (dist > 0.06 || Math.abs(targetPos.y - entry.to.y) > 0.04) {
            entry.from = {
              x: entry.rig.group.position.x,
              y: entry.rig.group.position.y,
              z: entry.rig.group.position.z,
            };
            entry.to = { ...targetPos };
            entry.progress = 0;
            entry.duration = Math.min(0.68, Math.max(0.32, 0.28 + dist * 0.065));
            entry.arcHeight = Math.min(2.3, 0.75 + dist * 0.16);
            entry.targetYaw = targetYaw;

            this.spawnSparkBurst(targetPos, h.status === 'home' ? 0xfde047 : 0x7dd3fc, 10);
          } else {
            entry.targetYaw = targetYaw;
          }
        }

        entry.rig.shieldDome.visible = h.shield;
        const isActiveOwner =
          state.screen === 'playing' &&
          state.phase === 'choose_action' &&
          p.id === activePlayer.id;
        const isFocused = isActiveOwner && h.id === this.effectiveHorseId;
        const isPlayable = isActiveOwner && playableHorseIds.has(h.id);

        entry.rig.activeRing.visible = isFocused;
        entry.rig.playableRing.visible = isPlayable && !isFocused;
      }
    }

    for (const [key, entry] of this.horses.entries()) {
      if (!neededKeys.has(key)) {
        this.scene.remove(entry.rig.group);
        this.horses.delete(key);
      }
    }
  }

  private syncMines(state: GameState): void {
    while (this.minesGroup.children.length > 0) {
      this.minesGroup.remove(this.minesGroup.children[0]);
    }
    for (const mine of state.mines) {
      const pos = getTrackWorldPos(mine.trackIndex);
      const model = createNavalMineModel(this.materials, this.pieceGeos, !this.isSoftwareGl);
      model.position.set(pos.x, pos.y, pos.z);
      this.minesGroup.add(model);
    }
  }

  private syncTargetBeacons(state: GameState): void {
    while (this.beaconsGroup.children.length > 0) {
      this.beaconsGroup.remove(this.beaconsGroup.children[0]);
    }
    if (state.screen !== 'playing') return;

    const isPlacingMine =
      state.phase === 'minigame' &&
      state.activeMiniGame?.kind === 'place_mine' &&
      !state.activeMiniGame.done;

    if (isPlacingMine) {
      for (let i = 0; i < 40; i++) {
        if (i % 10 === 0) continue;
        const pos = getTrackWorldPos(i);
        const ring = new THREE.Mesh(this.pieceGeos.targetRing, this.materials.targetMineMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(pos.x, TRACK_TOP_Y + 0.04, pos.z);
        ring.scale.setScalar(0.88);
        this.beaconsGroup.add(ring);
      }
      return;
    }

    if (state.phase !== 'choose_action') return;
    const activePlayer = state.players[state.currentPlayerIndex];

    const addBeacon = (pos: Vec3Tuple, mat: THREE.Material) => {
      const holder = new THREE.Group();
      holder.position.set(pos.x, pos.y, pos.z);

      const ring = new THREE.Mesh(this.pieceGeos.targetRing, mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.05;
      holder.add(ring);

      const gem = new THREE.Mesh(this.pieceGeos.targetGem, mat);
      gem.position.y = 1.28;
      gem.userData = { bobOffset: (pos.x + pos.z) * 0.4 };
      holder.add(gem);

      this.beaconsGroup.add(holder);
    };

    const seenTrack = new Set<number>();
    for (const move of this.legalMoves) {
      if (move.action === 'spawn') {
        const yardPos = getYardStallWorldPos(activePlayer.corner, move.horseId);
        addBeacon(yardPos, this.materials.targetHomeMat);
        continue;
      }
      if (move.horseId !== this.effectiveHorseId) continue;

      if (move.toStatus === 'home' && move.toHomeSlot !== null) {
        const homePos = getHomeStairWorldPos(activePlayer.corner, move.toHomeSlot);
        addBeacon(homePos, this.materials.targetHomeMat);
      } else if (
        move.toStatus === 'track' &&
        move.toTrackIndex !== null &&
        !seenTrack.has(move.toTrackIndex)
      ) {
        seenTrack.add(move.toTrackIndex);
        const pos = getTrackWorldPos(move.toTrackIndex);
        const mat =
          move.willKick.length > 0
            ? this.materials.targetKickMat
            : move.landingTileType === 'turbo'
              ? this.materials.targetTurboMat
              : this.materials.targetGoldMat;
        addBeacon(pos, mat);
      }
    }
  }

  /**
   * Computes 3D-projected floating spatial pills anchored right above playable horses & destination tiles.
   * Only fires callback when state changes (zero 60Hz React re-renders).
   */
  private syncSpatialAnchors(state: GameState): void {
    const anchors: SpatialAnchor[] = [];
    if (state.screen === 'playing' && state.phase === 'choose_action' && this.legalMoves.length > 0) {
      const activePlayer = state.players[state.currentPlayerIndex];

      // 1. Spawnable yard horse pill (first spawnable horse in yard so yard stays uncluttered)
      const firstSpawn = this.legalMoves.find((m) => m.action === 'spawn');
      if (firstSpawn) {
        const yardPos = getYardStallWorldPos(activePlayer.corner, firstSpawn.horseId);
        anchors.push({
          id: `move-${firstSpawn.id}`,
          kind: 'move',
          moveId: firstSpawn.id,
          horseId: firstSpawn.horseId,
          label: `Xuất Ngựa #${firstSpawn.horseId + 1}`,
          tone: 'gold',
          worldPos: { x: yardPos.x, y: yardPos.y + 1.55, z: yardPos.z },
        });
      }

      // 2. Destination move pills for the currently focused track horse
      const seenDest = new Set<string>();
      for (const move of this.legalMoves) {
        if (move.action === 'spawn') continue;
        if (move.horseId !== this.effectiveHorseId) continue;

        let worldPos: Vec3Tuple | null = null;
        let destKey = '';
        if (move.toStatus === 'home' && move.toHomeSlot !== null) {
          const p = getHomeStairWorldPos(activePlayer.corner, move.toHomeSlot);
          worldPos = { x: p.x, y: p.y + 1.12, z: p.z };
          destKey = `home-${move.toHomeSlot}`;
        } else if (move.toStatus === 'track' && move.toTrackIndex !== null) {
          const p = getTrackWorldPos(move.toTrackIndex);
          worldPos = { x: p.x, y: p.y + 1.12, z: p.z };
          destKey = `track-${move.toTrackIndex}`;
        }
        if (!worldPos || seenDest.has(destKey)) continue;
        seenDest.add(destKey);

        let label = move.diceUse === 'merge' ? `Gộp +${move.steps}` : `+${move.steps}`;
        let sublabel: string | undefined;
        let tone: SpatialAnchor['tone'] = move.diceUse === 'merge' ? 'violet' : 'cyan';

        if (move.toStatus === 'home') {
          label = `ĐÍCH +${move.steps}`;
          tone = 'gold';
        } else if (move.willKick.length > 0) {
          label = `ĐÁ! +${move.steps}`;
          tone = 'rose';
        } else if (move.landingTileType === 'turbo') {
          label = `+${move.steps}`;
          sublabel = 'Vọt +4';
          tone = 'teal';
        }

        anchors.push({
          id: `move-${move.id}`,
          kind: 'move',
          moveId: move.id,
          horseId: move.horseId,
          label,
          sublabel,
          tone,
          worldPos,
        });
      }

      // 3. Direct horse switcher pills above OTHER playable track horses
      const otherPlayableTrackIds = new Set<number>();
      for (const m of this.legalMoves) {
        if (m.action !== 'spawn' && m.horseId !== this.effectiveHorseId) {
          otherPlayableTrackIds.add(m.horseId);
        }
      }
      for (const horseId of otherPlayableTrackIds) {
        const h = activePlayer.horses.find((x) => x.id === horseId);
        if (!h) continue;
        const gIdx = getGlobalTrackIndex(activePlayer, h);
        if (gIdx === null) continue;
        const p = getTrackWorldPos(gIdx);
        anchors.push({
          id: `horse-${horseId}`,
          kind: 'horse',
          horseId,
          label: `Ngựa #${horseId + 1}`,
          tone: 'cyan',
          worldPos: { x: p.x, y: p.y + 1.55, z: p.z },
        });
      }
    }

    this.spatialAnchors = anchors;
    this.callbacks.onSpatialAnchorsChange?.(anchors);
  }

  private projectSpatialAnchors(): void {
    if (this.spatialAnchors.length === 0) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width <= 0 || height <= 0) return;

    for (const anchor of this.spatialAnchors) {
      const el = this.anchorElements.get(anchor.id);
      if (!el) continue;

      _projVec.set(anchor.worldPos.x, anchor.worldPos.y, anchor.worldPos.z);
      _projVec.project(this.camera);

      const inFront = _projVec.z >= -1 && _projVec.z <= 1;
      if (!inFront) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        continue;
      }

      const rawX = (_projVec.x * 0.5 + 0.5) * width;
      const rawY = (-_projVec.y * 0.5 + 0.5) * height;
      const x = Math.max(54, Math.min(width - 54, rawX));
      const y = Math.max(96, Math.min(height - 155, rawY));

      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
    }
  }

  private spawnSparkBurst(origin: Vec3Tuple, hexColor: number, count: number): void {
    const mat =
      hexColor === 0xfde047 ? this.materials.targetHomeMat : this.materials.targetGoldMat;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.set(origin.x, origin.y + 0.35, origin.z);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const speed = 1.2 + Math.random() * 1.8;
      this.sparksGroup.add(mesh);
      this.activeSparks.push({
        mesh,
        vel: new THREE.Vector3(
          Math.cos(angle) * speed,
          2.2 + Math.random() * 1.8,
          Math.sin(angle) * speed
        ),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.25,
      });
    }
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 320);
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov =
      aspect < 0.7 ? 62 : aspect < 0.95 ? 54 : CAMERA_PRESETS[this.cameraPreset].fov;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const now = performance.now();
    if (now - this.lastPointerMove < 55) return;
    this.lastPointerMove = now;
    const hit = this.pickInteractive(e);
    this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const moveDist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (moveDist > 8) return;
    if (!this.currentState || this.currentState.screen !== 'playing') return;

    const hit = this.pickInteractive(e);
    if (!hit) return;

    const state = this.currentState;
    const activePlayer = state.players[state.currentPlayerIndex];
    const isPlacingMine =
      state.phase === 'minigame' &&
      state.activeMiniGame?.kind === 'place_mine' &&
      !state.activeMiniGame.done;

    if (hit.kind === 'track' && isPlacingMine) {
      if (hit.trackIndex % 10 !== 0) {
        this.callbacks.onPlaceMine(hit.trackIndex);
      }
      return;
    }

    if (state.phase !== 'choose_action') return;

    // Direct 3D Horse Interaction to Move!
    if (hit.kind === 'horse') {
      if (hit.playerId !== activePlayer.id) return;
      const horseMoves = this.legalMoves.filter((m) => m.horseId === hit.horseId);
      if (horseMoves.length === 0) return;

      // 1. Yard horse with spawn move -> spawn immediately on 1 tap
      const spawnMove = horseMoves.find((m) => m.action === 'spawn');
      if (spawnMove) {
        this.callbacks.onExecuteMove(spawnMove.id);
        return;
      }

      // 2. Track horse with only 1 legal move -> move immediately on 1 tap
      if (horseMoves.length === 1) {
        this.callbacks.onExecuteMove(horseMoves[0].id);
        return;
      }

      // 3. Track horse ALREADY focused -> 2nd tap executes its best move immediately!
      if (hit.horseId === this.effectiveHorseId) {
        const best = pickBestMoveForHorse(horseMoves);
        this.callbacks.onExecuteMove(best.id);
        return;
      }

      // 4. Otherwise -> focus this horse & illuminate all its destination pills/beacons
      this.callbacks.onSelectHorse(hit.horseId);
      return;
    }

    if (hit.kind === 'track') {
      const targetMove =
        this.legalMoves.find(
          (m) =>
            m.horseId === this.effectiveHorseId &&
            m.toStatus === 'track' &&
            m.toTrackIndex === hit.trackIndex
        ) ??
        this.legalMoves.find(
          (m) => m.toStatus === 'track' && m.toTrackIndex === hit.trackIndex
        );
      if (targetMove) {
        this.callbacks.onExecuteMove(targetMove.id);
      }
      return;
    }

    if (hit.kind === 'home' && hit.corner === activePlayer.corner) {
      const homeMove =
        this.legalMoves.find(
          (m) =>
            m.horseId === this.effectiveHorseId &&
            m.toStatus === 'home' &&
            m.toHomeSlot === hit.slot
        ) ??
        this.legalMoves.find(
          (m) => m.toStatus === 'home' && m.toHomeSlot === hit.slot
        );
      if (homeMove) {
        this.callbacks.onExecuteMove(homeMove.id);
      }
    }
  };

  private pickInteractive(
    e: PointerEvent
  ):
    | { kind: 'horse'; playerId: number; horseId: number }
    | { kind: 'track'; trackIndex: number }
    | { kind: 'home'; corner: number; slot: number }
    | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_mouse, this.camera);

    const horseHits = this.raycaster.intersectObjects(this.horseHitProxies, false);
    if (horseHits.length > 0) {
      const data = horseHits[0].object.userData;
      if (data?.kind === 'horse') {
        return { kind: 'horse', playerId: data.playerId, horseId: data.horseId };
      }
    }

    const tileHits = this.raycaster.intersectObjects(this.boardInteractables, false);
    if (tileHits.length > 0) {
      const data = tileHits[0].object.userData;
      if (data?.kind === 'track') {
        return { kind: 'track', trackIndex: data.trackIndex };
      }
      if (data?.kind === 'home') {
        return { kind: 'home', corner: data.corner, slot: data.slot };
      }
    }
    return null;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 90);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const dt = Math.min((nowMs - this.lastTickMs) / 1000, 0.08);
    this.lastTickMs = nowMs;
    const elapsed = (nowMs - this.startTimeMs) / 1000;

    // 1. Animate Cosmic Starfield, Celestial Orbital Rings & Astral Crown Orrery
    this.starsMesh.rotation.y = elapsed * 0.014;
    this.orbitalRingsGroup.rotation.y = -elapsed * 0.045;
    this.crownOrbGroup.rotation.y = elapsed * 0.42;
    this.crownOrbGroup.position.y = 0.64 + Math.sin(elapsed * 2.1) * 0.045;
    if (this.crownOrreryRings.length >= 2) {
      this.crownOrreryRings[0].rotation.z = elapsed * 0.85;
      this.crownOrreryRings[1].rotation.y = -elapsed * 0.65;
    }

    // 2. Smoothly animate horses along parabolic hop arcs & turn to heading
    for (const h of this.horses.values()) {
      if (h.progress < 1) {
        h.progress = Math.min(1, h.progress + dt / h.duration);
        const pos = sampleHopArc(h.from, h.to, h.progress, h.arcHeight);
        h.rig.group.position.set(pos.x, pos.y, pos.z);

        const stretch = 1 + Math.sin(h.progress * Math.PI) * 0.14;
        const squash = 1 / Math.sqrt(stretch);
        h.rig.bodyGroup.scale.set(squash, stretch, squash);
        h.rig.shadowDisc.position.y = Math.max(0.014, h.to.y - pos.y + 0.014);
      } else {
        h.rig.bodyGroup.scale.set(1, 1, 1);
        h.rig.shadowDisc.position.y = 0.014;
      }

      const yawDelta = shortestAngleDelta(h.currentYaw, h.targetYaw);
      h.currentYaw += yawDelta * (1 - Math.exp(-10 * dt));
      h.rig.bodyGroup.rotation.y = h.currentYaw;

      if (h.rig.activeRing.visible) {
        h.rig.activeRing.rotation.z = elapsed * 1.5;
        if (h.progress >= 1) {
          h.rig.bodyGroup.position.y = Math.sin(elapsed * 5.0) * 0.055 + 0.085;
        }
      } else if (h.rig.playableRing.visible) {
        h.rig.playableRing.rotation.z = -elapsed * 0.9;
        if (h.progress >= 1) {
          h.rig.bodyGroup.position.y = Math.sin(elapsed * 3.6 + h.horseId) * 0.025 + 0.025;
        }
      } else {
        h.rig.bodyGroup.position.y = THREE.MathUtils.damp(h.rig.bodyGroup.position.y, 0, 10, dt);
      }
    }

    // 3. Animate glowing target beacons
    for (const child of this.beaconsGroup.children) {
      if (child instanceof THREE.Group && child.children.length >= 2) {
        const gem = child.children[1];
        const offset = (gem.userData?.bobOffset as number) ?? 0;
        gem.position.y = 1.28 + Math.sin(elapsed * 3.8 + offset) * 0.14;
        gem.rotation.y = elapsed * 2.2;
      }
    }

    // 4. Animate twin physical 3D starlight dice
    const updateDie = (
      mesh: THREE.Mesh,
      val: DieValue,
      spinAmount: number,
      targetQuat: THREE.Quaternion,
      baseY: number,
      yawRest: number
    ): number => {
      const nextSpin = Math.max(0, spinAmount - dt * 1.85);
      const e = getDieFaceEuler(val);
      _dieEuler.set(e.x, e.y + yawRest, e.z, 'YXZ');
      targetQuat.setFromEuler(_dieEuler);

      if (nextSpin > 0.001) {
        mesh.rotation.x += dt * 13 * nextSpin;
        mesh.rotation.y += dt * 10 * nextSpin;
        mesh.rotation.z += dt * 8 * nextSpin;
        mesh.position.y = baseY + Math.sin(nextSpin * Math.PI) * 0.95;
      } else {
        mesh.quaternion.slerp(targetQuat, 1 - Math.exp(-12 * dt));
        mesh.position.y = THREE.MathUtils.damp(mesh.position.y, baseY, 12, dt);
      }
      return nextSpin;
    };

    this.die1Spin = updateDie(this.dieMesh1, this.die1Val, this.die1Spin, _dieQuat1, -0.2, 0.24);
    this.die2Spin = updateDie(this.dieMesh2, this.die2Val, this.die2Spin, _dieQuat2, -0.2, -0.32);

    // 5. Update celebratory cosmic spark particles
    for (let i = this.activeSparks.length - 1; i >= 0; i--) {
      const p = this.activeSparks[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.sparksGroup.remove(p.mesh);
        this.activeSparks.splice(i, 1);
        continue;
      }
      p.vel.y -= 7.8 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.y += dt * 6;
      const scale = Math.max(0.01, 1 - p.life / p.maxLife);
      p.mesh.scale.setScalar(scale);
    }

    // 6. Camera Choreography
    if (this.titleShowcaseMode) {
      const angle = elapsed * 0.14 + 0.55;
      const radius = 14.8;
      _targetCamPos.set(Math.sin(angle) * radius, 9.6, Math.cos(angle) * radius);
      _targetLookAt.set(-1.5, 0.25, 0.0);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetCamPos.x, 3.2, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetCamPos.y, 3.2, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetCamPos.z, 3.2, dt);
      this.controls.target.lerp(_targetLookAt, 1 - Math.exp(-4 * dt));
      this.camera.lookAt(this.controls.target);
    } else {
      if (this.cameraTransitionActive) {
        const preset = CAMERA_PRESETS[this.cameraPreset];
        _targetCamPos.set(preset.position.x, preset.position.y, preset.position.z);
        _targetLookAt.set(preset.target.x, preset.target.y, preset.target.z);

        const lambda = 5.2;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetCamPos.x, lambda, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetCamPos.y, lambda, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetCamPos.z, lambda, dt);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _targetLookAt.x, lambda, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _targetLookAt.y, lambda, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _targetLookAt.z, lambda, dt);

        if (
          this.camera.position.distanceTo(_targetCamPos) < 0.08 &&
          this.controls.target.distanceTo(_targetLookAt) < 0.05
        ) {
          this.cameraTransitionActive = false;
        }
      }
      this.controls.update();
    }

    if (this.trauma > 0.005) {
      const shake = this.trauma * this.trauma * 0.14;
      this.camera.position.x += Math.sin(elapsed * 48) * shake;
      this.camera.position.y += Math.cos(elapsed * 41) * shake * 0.6;
      this.trauma = Math.max(0, this.trauma - dt * 2.2);
    }

    this.renderer.render(this.scene, this.camera);
    this.projectSpatialAnchors();

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.controls.dispose();
    this.pieceGeos.dispose();
    this.sparkGeo.dispose();
    for (const g of this.arenaDisposables) g.dispose();
    for (const m of this.arenaDisposableMats) m.dispose();
    this.materials.dispose();
    this.textures.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
