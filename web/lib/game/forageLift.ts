/**
 * Taking a thing from the world into a hand (specs/polish/forage-craft-museum.md): at the act's contact frame (and the
 * server's yes) it leaves where it lay in a short arc up to the picker's hand and shrinks into it, never a pop; the
 * Bag's fly-in takes it from there. The hand is the picker's own (an avatar's position and facing), so another
 * player's pickup draws the same way on their avatar. Pure; writes into caller-owned objects.
 */
export interface XYZ { x: number; y: number; z: number }
/**
 * `t0`: performance.now() when it left the ground; `from` where it was; `to` the hand it goes to. `rise`: a dug-up
 * find first rises straight up out of its hole by `riseBy` over this many ms, turning, floats there `hold` ms to be
 * seen, then goes to the hand. `follow`: a live point read every frame in place of `to` (her palm); `rest`: ms it
 * rests full size at `follow` or `to` after arriving (her body), before it shrinks in.
 */
export interface Lift { t0: number; from: XYZ; to: XYZ; ms: number; rise?: number; riseBy?: number; hold?: number; follow?: XYZ; rest?: number }
/** How long the lift takes (ms), how high its arc rises over the straight line (world units), and how long a rested thing takes to shrink into the bag (ms). */
export const LIFT = { ms: 300, arc: 0.22, shrink: 220 } as const;
/** How far a dug-up find floats up and back over its hold. */
const DIG_FLOAT = 0.07;

/** Her body's right palm in the world (ModelBody writes it every frame while she is the player): a thing she picks up rests there while she looks at it. */
export const palm: XYZ & { on: boolean } = { x: 0, y: 0, z: 0, on: false };
/** How long a lift lasts in all (ms): the rise and its hold, the travel, and for a rested thing its rest in the hand and its shrink. */
export const liftMs = (l: Lift) => (l.rise ?? 0) + (l.hold ?? 0) + l.ms + (l.rest !== undefined ? l.rest + LIFT.shrink : 0);

/** Where the hand of a character standing at `at` (its feet) facing `yaw` holds something up to look at it. */
export function handOf(at: XYZ, yaw: number, out: XYZ = { x: 0, y: 0, z: 0 }): XYZ {
  out.x = at.x + Math.sin(yaw) * 0.24;
  out.y = at.y + 0.62;
  out.z = at.z + Math.cos(yaw) * 0.24;
  return out;
}

/** The lifted thing at `now`: position and scale into `out`; false once it has gone into the hand. */
export function liftPose(l: Lift, now: number, out: { x: number; y: number; z: number; scale: number }): boolean {
  const rise = l.rise ?? 0, by = l.riseBy ?? 0, up = rise + (l.hold ?? 0);
  if (rise > 0 && now - l.t0 < up) {
    const r = Math.min(1, Math.max(0, (now - l.t0) / rise));
    out.x = l.from.x; out.z = l.from.z;
    // Up, then floating over its hole for the hold (round 7, David: "once it s out it floats out and rodatates").
    out.y = l.from.y + by * (1 - (1 - r) ** 3) + DIG_FLOAT * Math.sin(Math.PI * Math.max(0, (now - l.t0 - rise) / (l.hold || 1)));
    out.scale = 1 + 0.08 * Math.sin(r * Math.PI);
    return true;
  }
  const to = l.follow ?? l.to;
  const e = Math.min(1, Math.max(0, (now - l.t0 - up) / l.ms));
  const k = e * e * (3 - 2 * e), fy = l.from.y + by;
  out.x = l.from.x + (to.x - l.from.x) * k;
  out.z = l.from.z + (to.z - l.from.z) * k;
  out.y = fy + (to.y - fy) * k + Math.sin(Math.PI * e) * LIFT.arc;
  if (l.rest === undefined) {
    // It pops up a touch as it leaves the ground, then shrinks into the hand.
    out.scale = e < 0.25 ? 1 + 0.12 * Math.sin((e / 0.25) * Math.PI) : 1 - 0.8 * ((e - 0.25) / 0.75) ** 1.4;
    return e < 1;
  }
  // Rested (her body): it pops up as it leaves the ground, rests in the palm while she looks at it, then shrinks into the bag.
  const after = now - l.t0 - up - l.ms;
  if (after <= 0) { out.scale = e < 0.25 ? 1 + 0.12 * Math.sin((e / 0.25) * Math.PI) : 1; return true; }
  out.x = to.x; out.y = to.y; out.z = to.z;
  const s = (after - l.rest) / LIFT.shrink;
  out.scale = s <= 0 ? 1 : Math.max(0, 1 - s * s);
  return s < 1;
}
