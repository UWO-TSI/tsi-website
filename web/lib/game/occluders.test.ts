import { describe, expect, it } from "vitest";
import "@/lib/game/world/member";
import { buildingWalls, villageIsland } from "./defaultIsland";
import { boxEntry, boxOccluder, canopyAround, groundBlocks, lineBlocked, segmentHitsBox, treeOccluder } from "./occluders";
import { DEFAULT_PITCH, ORBIT_DISTANCE, PITCH_MIN, orbitOffset } from "./orbitCamera";
import { objectsOf, village } from "./villageMap";

const v = (x: number, y: number, z: number) => ({ x, y, z });
/** The rig's eye for a player at (x, z) on flat ground, and their chest (the line of sight the cut follows). */
const sight = (x: number, z: number, yaw: number, pitch = DEFAULT_PITCH) => {
  const [ox, oy, oz] = orbitOffset(yaw, pitch, ORBIT_DISTANCE);
  return { eye: v(x + Math.sin(yaw) * 1.5 + ox, 0.7 + oy, z + Math.cos(yaw) * 1.5 + oz), chest: v(x, 1, z) };
};

describe("occluder selection", () => {
  const hq = boxOccluder(0, 9.35, 3.5, 2.65, 0, 5);
  it("a building between the camera and the player is in the way; beside or behind them it is not", () => {
    // Behind the clubhouse with the camera south of it (yaw 0 looks +z): in the way.
    let s = sight(0, 13.6, 0);
    expect(lineBlocked(s.eye, s.chest, [hq])).toBe(true);
    // In front of its door, the camera turned round to look back at it (yaw π): in the way.
    s = sight(0, 5.2, Math.PI);
    expect(lineBlocked(s.eye, s.chest, [hq])).toBe(true);
    // In front of its door with today's view: the clubhouse is behind them.
    s = sight(0, 5.2, 0);
    expect(lineBlocked(s.eye, s.chest, [hq])).toBe(false);
    // Off to the side.
    s = sight(8, 13.6, 0);
    expect(lineBlocked(s.eye, s.chest, [hq])).toBe(false);
  });
  it("a low line of sight passes under a canopy's crown only when the tree is not in front", () => {
    const tree = treeOccluder(0, 3, 0);
    let s = sight(0, 0, Math.PI, PITCH_MIN); // the tree between them and a camera to the north
    expect(lineBlocked(s.eye, s.chest, [tree])).toBe(true);
    s = sight(0, 0, 0, PITCH_MIN); // the tree ahead of them, the camera behind
    expect(lineBlocked(s.eye, s.chest, [tree])).toBe(false);
  });
  it("the slab test: through, short of, over, touching, and along an axis", () => {
    const box = { x: 0, z: 0, hx: 1, hz: 1, y0: 0, y1: 2 };
    expect(segmentHitsBox(v(-5, 1, 0), v(5, 1, 0), box)).toBe(true);
    expect(segmentHitsBox(v(-5, 1, 0), v(-2, 1, 0), box)).toBe(false);
    expect(segmentHitsBox(v(-5, 3, 0), v(5, 3, 0), box)).toBe(false);
    expect(segmentHitsBox(v(-5, 2, 0), v(5, 2, 0), box)).toBe(true);
    expect(segmentHitsBox(v(0, 5, 0), v(0, 1, 0), box)).toBe(true); // straight down into it
    expect(segmentHitsBox(v(3, 5, 0), v(3, 1, 0), box)).toBe(false);
    expect(segmentHitsBox(v(0, 1, 0), v(0, 1, 0), box)).toBe(true); // a point inside
  });
  it("a turned box: its own walls, not the square round it", () => {
    // 4 by 1 turned an eighth: the diagonal through its middle hits it, a line through the bounding square's corner misses.
    const wall = boxOccluder(0, 0, 2, 0.5, 0, 3, Math.PI / 4);
    expect(segmentHitsBox(v(-3, 1, -3), v(3, 1, 3), wall)).toBe(true);
    expect(segmentHitsBox(v(-3, 1, 0), v(0, 1, -3), wall)).toBe(false);
    expect(segmentHitsBox(v(-3, 1, 0), v(0, 1, -3), boxOccluder(0, 0, 2, 0.5, 0, 3))).toBe(false);
    expect(segmentHitsBox(v(-3, 1, 0), v(0, 1, -3), boxOccluder(0, 0, 1.77, 1.77, 0, 3))).toBe(true);
    // Its entry: the turned box entered halfway along a line through its middle.
    expect(boxEntry(boxOccluder(0, 0, 1, 1, 0, 3, Math.PI / 2), -2, 1, 0, 4, 0, 0)).toBeCloseTo(0.25);
  });
  it("picks the occluders on the line and only those", () => {
    const list = [hq, boxOccluder(10, -6, 3.25, 1.8, 0, 5), treeOccluder(0, 11.5, 0), treeOccluder(-12, 0, 0)];
    const s = sight(0, 14.5, 0);
    expect(list.flatMap((o, i) => (segmentHitsBox(s.eye, s.chest, o) ? [i] : []))).toEqual([0, 2]);
  });
});

describe("standing in a canopy (world audit item 9)", () => {
  const oak = treeOccluder(14, -12, 0), hq = boxOccluder(0, 9.35, 3.5, 2.65, 0, 5);
  it("a head inside a tree's crown is in it, on the camera's side of the trunk or not; a building never is", () => {
    // The audit's spot: a step west of the oak, the camera looking past them at it.
    expect(canopyAround(v(13.1, 1.3, -12), [hq, oak])).toBe(true);
    expect(canopyAround(v(14.9, 1.3, -12), [hq, oak])).toBe(true);
    expect(canopyAround(v(12.2, 1.3, -12), [hq, oak])).toBe(false); // clear of the crown
    expect(canopyAround(v(0, 1.3, 9.35), [hq])).toBe(false);
  });
  it("the line of sight to them counts as blocked from any side", () => {
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const s = sight(13.1, -12, yaw);
      expect(lineBlocked(s.eye, s.chest, [oak]), `yaw ${yaw}`).toBe(true);
    }
  });
});

describe("the ground in the way", () => {
  /** A canyon floor at 0 with walls 3 high beyond |x| > 6. */
  const canyon = (x: number) => (Math.abs(x) > 6 ? 3 : 0);
  it("a canyon wall between a low camera and the player blocks; looking along the canyon does not", () => {
    let s = sight(5, 0, -Math.PI / 2, PITCH_MIN); // the camera out over the east wall (+x), looking west at them
    expect(s.eye.x).toBeGreaterThan(6);
    expect(groundBlocks(s.eye, s.chest, canyon)).toBe(true);
    s = sight(5, 0, 0, PITCH_MIN); // along the canyon
    expect(groundBlocks(s.eye, s.chest, canyon)).toBe(false);
  });
  it("flat ground and the slope they stand on never block", () => {
    const s = sight(0, 0, 1.2, PITCH_MIN);
    expect(groundBlocks(s.eye, s.chest, () => 0)).toBe(false);
    expect(groundBlocks(s.eye, s.chest, (x, z) => (Math.hypot(x, z) < 0.9 ? 0.9 : 0))).toBe(false);
  });
});

describe("the plaza at the lowest tilt (occluder-fix, 2026-12-04)", () => {
  // The member world's occluders as DefaultIslandWorld builds them: the buildings' walls and the trees' canopies.
  const v0 = village(), island = villageIsland(v0);
  const occluders = [...buildingWalls(v0).map(w => boxOccluder(w.x, w.z, w.hw, w.hd, island.ground(w.x, w.z), 5, w.yaw)),
    ...objectsOf("tree", v0).map(t => treeOccluder(t.x, t.z, island.ground(t.x, t.z)))];
  /** The follow rig at the shoot's framing (zoom 1.4), kept above the ground, and the chest and head the cut looks at. */
  const blocked = (x: number, z: number, yaw: number) => {
    const y = island.ground(x, z), [ox, oy, oz] = orbitOffset(yaw, PITCH_MIN, ORBIT_DISTANCE * 1.4);
    const eye = v(x + Math.sin(yaw) * 1.5 + ox, y + 0.7 + oy, z + Math.cos(yaw) * 1.5 + oz);
    eye.y = Math.max(eye.y, island.ground(eye.x, eye.z) + 0.8);
    return lineBlocked(eye, v(x, y + 1, z), occluders) || lineBlocked(eye, v(x, y + 1.3, z), occluders) || groundBlocks(eye, v(x, y + 1, z), island.ground);
  };
  it("open plaza views are clear: past the monument, the shop's porch, a house's yard", () => {
    expect(blocked(22, 47, Math.PI)).toBe(false); // the monument (a sign) between her and the camera
    expect(blocked(35, 56, 7 * Math.PI / 8)).toBe(false); // in front of the shop's walls
    expect(blocked(37, 57, 11 * Math.PI / 8)).toBe(false); // a house turned an eighth, off its corner
    expect(blocked(28, 40, Math.PI / 4)).toBe(false);
  });
  it("a building that is really in the way still cuts: behind the shop, the camera on the plaza side", () => {
    expect(blocked(33, 73, 0)).toBe(true);
  });
  it("the walls are the buildings' own: none of them is the monument", () => {
    const monument = objectsOf("landmark", v0).find(o => o.id === "monument")!;
    expect(buildingWalls(v0).some(w => Math.hypot(w.x - monument.x, w.z - monument.z) < 2)).toBe(false);
  });
});
