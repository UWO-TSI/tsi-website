// Every frame (30 fps) of CreatorCrouch in a clip file, her at the Kneel point in the boat's frame (she rides the boat):
// legs' closest approach to the hull's inside wall (signed, + = through) and the floor, the deepest any other part goes
// into the boat, and how far her hands move and turn over the loop.
import * as THREE from "three"; import { loadBoat } from "./boat.mjs"; import { loadHer, setClip, place, verts, depth, wall } from "./her.mjs"; import { measure } from "./measure.mjs";
const [file] = process.argv.slice(2);
const boat = await loadBoat(), her = await loadHer(file, "cur.rbxmx");
const c = her.clips.find(a => a.name === "CreatorCrouch");
const R = { frames: 0, legWall: -9, legWallAt: null, legFloor: 9, rest: 0, restAt: null, hand: 0, palmMin: 9, gapMin: 9, gapMax: -9, seenMin: 9, seenMax: 0, faceMax: 0 };
let first = null;
for (let f = 0; f <= Math.round(c.duration * 30); f++) {
  const t = f / 30; setClip(her, "CreatorCrouch", t); place(her, -0.58, 0.55); R.frames++;
  for (const part of Object.keys(her.meshes)) { const leg = /Leg|Foot/.test(part);
    for (const p of verts(her, part)) {
      if (leg) { const w = wall(boat, p); if (w > R.legWall) { R.legWall = w; R.legWallAt = [part, +t.toFixed(2), ...p.toArray().map(x => +x.toFixed(3))]; } R.legFloor = Math.min(R.legFloor, p.y); }
      else if (!/Hand/.test(part)) { const d = depth(boat, p, false); if (d > R.rest) { R.rest = d; R.restAt = [part, +t.toFixed(2)]; } }
    } }
  const m = measure(boat, her, 2, { aim: 0.2, dist: 4.0, azimuth: 3.7, elevation: 1.11 });
  const hs = [...verts(her, "LeftHand", 4), ...verts(her, "RightHand", 4)];
  if (!first) first = hs.map(v => v.clone()); else R.hand = Math.max(R.hand, ...hs.map((v, i) => v.distanceTo(first[i])));
  for (const s of ["Left", "Right"]) { R.palmMin = Math.min(R.palmMin, -m[s].palm[1]); R.gapMin = Math.min(R.gapMin, m[s].gap, -m[s].pen); R.gapMax = Math.max(R.gapMax, m[s].gap); }
  R.seenMin = Math.min(R.seenMin, m.torsoSeen); R.seenMax = Math.max(R.seenMax, m.torsoSeen); R.faceMax = Math.max(R.faceMax, m.faceAngle);
}
console.log(JSON.stringify(R, (k, v) => typeof v === "number" ? +v.toFixed(4) : v));
