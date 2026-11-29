/**
 * The strafe lock (specs/movement/tech.md, lane movement-tech): shift-lock style, her facing follows the camera's yaw
 * and she strafes, back-pedals and dashes left, right and back. `on` is the toggle (the key, the touch button);
 * `active` is what PlayerAvatar decided this frame (the toggle, or combat's aim hold), read by the follow camera.
 */
import type { ClipName } from "@/lib/game/character/clips";

export const strafeLock = { on: false, active: false };
const EVENT = "tsi:strafe-lock";
export function toggleStrafeLock() {
  strafeLock.on = !strafeLock.on;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}
export function subscribeStrafeLock(listener: () => void) {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
export const readStrafeLock = () => strafeLock.on;

/** Her travel against her facing: forward within 45 degrees, back past 135, else left or right; `HOLD` degrees of hysteresis keep a diagonal from flickering. */
export type Sector = "F" | "L" | "R" | "B";
const HOLD = (10 * Math.PI) / 180, Q = Math.PI / 4, H = (3 * Math.PI) / 4;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export function strafeSector(heading: number, yaw: number, prev: Sector = "F"): Sector {
  const rel = wrap(heading - yaw), a = Math.abs(rel);
  const pick = (x: number): Sector => (x < Q ? "F" : x > H ? "B" : rel > 0 ? "L" : "R");
  const now = pick(a);
  if (now === prev) return now;
  // Leaving the last sector only once past its edge by HOLD.
  const held = prev === "F" ? a < Q + HOLD : prev === "B" ? a > H - HOLD : (prev === "L") === rel > 0 && a > Q - HOLD && a < H + HOLD;
  return held ? prev : now;
}

/** The clip a gait or the dash plays in a sector; forward keeps its own. */
const VARIANTS: Partial<Record<ClipName, Record<Exclude<Sector, "F">, ClipName>>> = {
  Walk: { L: "StrafeL", R: "StrafeR", B: "WalkBack" },
  Jog: { L: "StrafeJogL", R: "StrafeJogR", B: "JogBack" },
  // Sideways and backwards stop at the jog (played faster with speed): the long sprint strides are forward only.
  Run: { L: "StrafeJogL", R: "StrafeJogR", B: "JogBack" },
  Dash: { L: "DashL", R: "DashR", B: "DashB" },
};
export function strafeClip(clip: ClipName, sector: Sector): ClipName {
  return sector === "F" ? clip : VARIANTS[clip]?.[sector] ?? clip;
}

/** The camera's lag while locked: the focus trails her sideways move by LAG s of it, at most LAG_MAX u; her forward move keeps the usual lead. */
export const LAG = 0.12, LAG_MAX = 1, LAG_RATE = 5;
export function strafeFocus(vx: number, vz: number, yaw: number, lead: number): [number, number] {
  const fx = Math.sin(yaw), fz = Math.cos(yaw), fwd = vx * fx + vz * fz, sx = vx - fwd * fx, sz = vz - fwd * fz;
  const side = Math.hypot(sx, sz), k = side > 1e-6 ? -Math.min(LAG_MAX, side * LAG) / side : 0;
  const ahead = Math.min(lead, Math.abs(fwd) * 0.12) * Math.sign(fwd);
  return [fx * ahead + sx * k, fz * ahead + sz * k];
}

/**
 * Her lean into the move (FlameMagicMoveset's `Leaning` by RolfSpeaker, reused with credit, specs/movement/tech.md): the body tips
 * LEAN degrees times the move's sideways part toward it (the hips counter it, so the legs stay under her) and, under
 * the strafe lock, LEAN times its forward part forward (or back); none below LEAN_MIN u/s. Its smoothing: 0.2 of the way
 * a 60 Hz frame. Returns [pitch, roll] in degrees: pitch + forward, roll + toward her right.
 */
export const LEAN = 10, LEAN_MIN = 0.6, LEAN_EASE = 0.2;
export function moveLean(heading: number, yaw: number, speed: number, locked: boolean): [number, number] {
  if (speed < LEAN_MIN) return [0, 0];
  const rel = wrap(heading - yaw);
  return [locked ? LEAN * Math.cos(rel) : 0, -LEAN * Math.sin(rel)];
}
/** The lean's ease this step: 0.2 of the way a 60 Hz frame, at any frame rate. */
export const leanEase = (dt: number) => 1 - (1 - LEAN_EASE) ** (dt * 60);
