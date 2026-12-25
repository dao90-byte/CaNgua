import { HOME_STAIR_COORDS, TRACK_LENGTH, TRACK_TILES } from '../game/board';
import type { DieValue } from '../game/types';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export const TILE_SPACING = 1.04;
export const BOARD_HALF_SPAN = 5.5 * TILE_SPACING;
export const FELT_TOP_Y = 0.0;
export const TRACK_TILE_HEIGHT = 0.15;
export const TRACK_TOP_Y = FELT_TOP_Y + TRACK_TILE_HEIGHT;
export const STABLE_TOP_Y = FELT_TOP_Y + 0.16;

export type CameraPresetId = 'hero' | 'top' | 'cinema';

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  position: Vec3Tuple;
  target: Vec3Tuple;
  fov: number;
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPresetConfig> = {
  hero: {
    id: 'hero',
    label: 'Góc 3D',
    position: { x: 0.45, y: 15.8, z: 14.8 },
    target: { x: 0.35, y: 0.0, z: 1.55 },
    fov: 38,
  },
  top: {
    id: 'top',
    label: 'Trên Cao',
    position: { x: 0.3, y: 21.2, z: 3.4 },
    target: { x: 0.3, y: 0.0, z: 1.15 },
    fov: 38,
  },
  cinema: {
    id: 'cinema',
    label: 'Cận Cảnh',
    position: { x: 9.8, y: 7.4, z: 10.2 },
    target: { x: 0.2, y: 0.45, z: 0.4 },
    fov: 36,
  },
};

export function gridToWorld(row: number, col: number, y = TRACK_TOP_Y): Vec3Tuple {
  return {
    x: (col - 5) * TILE_SPACING,
    y,
    z: (row - 5) * TILE_SPACING,
  };
}

export function getTrackWorldPos(trackIndex: number): Vec3Tuple {
  const safeIdx = ((trackIndex % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  const tile = TRACK_TILES[safeIdx];
  return gridToWorld(tile.row, tile.col, TRACK_TOP_Y);
}

export function getTrackHeadingYaw(trackIndex: number): number {
  const safeIdx = ((trackIndex % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  const nextIdx = (safeIdx + 1) % TRACK_LENGTH;
  const curr = getTrackWorldPos(safeIdx);
  const next = getTrackWorldPos(nextIdx);
  return Math.atan2(next.x - curr.x, next.z - curr.z);
}

export function getHomeStairTopY(slot: number): number {
  const clamped = Math.max(1, Math.min(4, slot));
  return TRACK_TOP_Y + clamped * 0.095;
}

export function getHomeStairWorldPos(corner: number, slot: number): Vec3Tuple {
  const stairs = HOME_STAIR_COORDS[corner] ?? HOME_STAIR_COORDS[0];
  const entry = stairs.find((s) => s.slot === slot) ?? stairs[0];
  return gridToWorld(entry.row, entry.col, getHomeStairTopY(entry.slot));
}

export function getCornerCenterWorld(corner: number): Vec3Tuple {
  switch (corner) {
    case 0:
      return gridToWorld(1.5, 1.5, STABLE_TOP_Y);
    case 1:
      return gridToWorld(1.5, 8.5, STABLE_TOP_Y);
    case 2:
      return gridToWorld(8.5, 8.5, STABLE_TOP_Y);
    case 3:
    default:
      return gridToWorld(8.5, 1.5, STABLE_TOP_Y);
  }
}

const STALL_LOCAL_OFFSETS: [number, number][] = [
  [-0.95, -0.82],
  [0.95, -0.82],
  [-0.95, 0.82],
  [0.95, 0.82],
];

export function getYardStallWorldPos(corner: number, horseId: number): Vec3Tuple {
  const center = getCornerCenterWorld(corner);
  const [ox, oz] = STALL_LOCAL_OFFSETS[horseId % STALL_LOCAL_OFFSETS.length];
  return {
    x: center.x + ox,
    y: STABLE_TOP_Y + 0.02,
    z: center.z + oz,
  };
}

export function getHeadingTowardCenter(pos: Vec3Tuple): number {
  return Math.atan2(-pos.x, -pos.z);
}

/**
 * Computes non-overlapping sub-tile offset when 2+ horses share the same track tile.
 */
export function getStackOffset(stackIndex: number, stackCount: number): { dx: number; dz: number } {
  if (stackCount <= 1) return { dx: 0, dz: 0 };
  const radius = stackCount === 2 ? 0.22 : 0.26;
  const angle = (stackIndex / stackCount) * Math.PI * 2 + Math.PI * 0.25;
  return {
    dx: Math.cos(angle) * radius,
    dz: Math.sin(angle) * radius,
  };
}

/**
 * Exact Euler rotations (XYZ) that put each die face (1..6) facing straight UP (+Y)
 * assuming BoxGeometry material order:
 * 0:+X (3), 1:-X (4), 2:+Y (1), 3:-Y (6), 4:+Z (2), 5:-Z (5)
 */
export function getDieFaceEuler(value: DieValue): Vec3Tuple {
  const HALF_PI = Math.PI / 2;
  switch (value) {
    case 1:
      return { x: 0, y: 0, z: 0 };
    case 6:
      return { x: Math.PI, y: 0, z: 0 };
    case 2:
      return { x: -HALF_PI, y: 0, z: 0 };
    case 5:
      return { x: HALF_PI, y: 0, z: 0 };
    case 3:
      return { x: 0, y: 0, z: HALF_PI };
    case 4:
      return { x: 0, y: 0, z: -HALF_PI };
  }
}

/**
 * Evaluates a parabolic hop arc between two 3D points for progress t in [0, 1].
 */
export function sampleHopArc(
  from: Vec3Tuple,
  to: Vec3Tuple,
  t: number,
  arcHeight = 1.05
): Vec3Tuple {
  const u = Math.max(0, Math.min(1, t));
  const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  const lift = Math.sin(u * Math.PI) * arcHeight;
  return {
    x: from.x + (to.x - from.x) * ease,
    y: from.y + (to.y - from.y) * ease + lift,
    z: from.z + (to.z - from.z) * ease,
  };
}
