import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCornerCenterWorld,
  getDieFaceEuler,
  getHomeStairTopY,
  getHomeStairWorldPos,
  getStackOffset,
  getTrackHeadingYaw,
  getTrackWorldPos,
  getYardStallWorldPos,
  sampleHopArc,
  TRACK_TOP_Y,
} from './coords';

test('all 40 track tiles map to distinct non-overlapping 3D positions above felt', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const p = getTrackWorldPos(i);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
    assert.equal(p.y, TRACK_TOP_Y);
    const key = `${p.x.toFixed(2)},${p.z.toFixed(2)}`;
    assert.ok(!seen.has(key), `Duplicate track position at index ${i}`);
    seen.add(key);

    const yaw = getTrackHeadingYaw(i);
    assert.ok(Number.isFinite(yaw));
  }
});

test('victory stairways ascend monotonically toward the center crown for all 4 corners', () => {
  for (let corner = 0; corner < 4; corner++) {
    let prevY = TRACK_TOP_Y;
    let prevDist = Infinity;
    for (let slot = 1; slot <= 4; slot++) {
      const p = getHomeStairWorldPos(corner, slot);
      assert.ok(p.y > prevY, `Corner ${corner} slot ${slot} should ascend`);
      assert.equal(p.y, getHomeStairTopY(slot));
      const dist = Math.hypot(p.x, p.z);
      assert.ok(dist < prevDist, `Corner ${corner} slot ${slot} should approach center`);
      prevY = p.y;
      prevDist = dist;
    }
  }
});

test('corner stables and 4 horse stalls sit symmetrically in all 4 quadrants without collisions', () => {
  const allStalls: { x: number; z: number }[] = [];
  for (let corner = 0; corner < 4; corner++) {
    const center = getCornerCenterWorld(corner);
    assert.ok(Math.abs(center.x) > 3 && Math.abs(center.z) > 3);
    for (let h = 0; h < 4; h++) {
      const s = getYardStallWorldPos(corner, h);
      for (const other of allStalls) {
        const dist = Math.hypot(s.x - other.x, s.z - other.z);
        assert.ok(dist > 1.2, 'Stalls must stay comfortably separated');
      }
      allStalls.push(s);
    }
  }
});

test('multi-horse tile stack offsets, die orientations, and hop arcs behave cleanly', () => {
  const single = getStackOffset(0, 1);
  assert.equal(single.dx, 0);
  assert.equal(single.dz, 0);

  const pair0 = getStackOffset(0, 2);
  const pair1 = getStackOffset(1, 2);
  assert.ok(Math.hypot(pair0.dx - pair1.dx, pair0.dz - pair1.dz) > 0.3);

  for (const face of [1, 2, 3, 4, 5, 6] as const) {
    const euler = getDieFaceEuler(face);
    assert.ok(Number.isFinite(euler.x) && Number.isFinite(euler.y) && Number.isFinite(euler.z));
  }

  const from = { x: 0, y: 0.15, z: 0 };
  const to = { x: 2, y: 0.5, z: 0 };
  const start = sampleHopArc(from, to, 0, 1.2);
  const mid = sampleHopArc(from, to, 0.5, 1.2);
  const end = sampleHopArc(from, to, 1, 1.2);
  assert.equal(start.x, 0);
  assert.equal(end.x, 2);
  assert.ok(mid.y > Math.max(from.y, to.y) + 1.0, 'Hop apex must rise cleanly above tiles');
});
