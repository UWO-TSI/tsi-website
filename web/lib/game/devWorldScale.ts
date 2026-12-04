/**
 * The follow camera's preset for her body (CAM_PRESET: production once HER_BODY_DEFAULT is on), and the rest dev only
 * (lane character-run round 2): a prototype of a bigger world round a 2.0 m body, and a closer camera.
 *   ?world=<f>  the world drawn f times bigger round the player (1.5, 1.75, 2.0)
 *   ?cam=<c>    the follow camera's distance, look-ahead and look height times c (1 = today, 0.7 = closer)
 *   ?pitch=<r>  the follow camera's default tilt in radians (today 0.60); the tilt band opens up to fit it
 * Done as its exact visual equivalent: the world keeps its numbers and the player's body and the follow camera shrink
 * by 1/f instead, so ground, walls, doors, prompts and residents agree with no change to sampling. Production: 1 and 1.
 * Not scaled (a real rescale would): her speeds, jump and collision radius, fog, shadow and LOD distances.
 */
import { playerBody } from "./character/herBody";

const q = process.env.NODE_ENV !== "production" && typeof location !== "undefined" ? new URLSearchParams(location.search) : null;
const num = (k: string) => { const v = Number(q?.get(k)); return v > 0 ? v : 1; };
/**
 * ?campreset=a|b|c (lane body-push round 2, for David to pick; ledger row 346: "change the camera to be higher up"):
 * the follow camera fitted to her 2.07 m body. `aim`: the look point over her feet (m); `pitch`: the default tilt and
 * `pitchMax` the top of the tilt band (rad); `cam`: the follow distance and look-ahead, times today's; `zoom`: the
 * wheel's band, times that distance. The rooms (ROOM_CAM) take the aim, the cam and at least their own tilt.
 * a: today's, sized for the 1.36 m body (the look 0.7 up). b: a moderate raise (character-run page 5's 0.70 tilt at
 * cam 0.75). c: the 0.80 tilt of character-run page 4 (cam 0.56). At spawn, 1280x800, she is 0.16, 0.19 and 0.22 of
 * the screen's height on a, b and c.
 * b and c look at half her height (0.7 was about half of today's body) and zoom from over her shoulder (about 4 m) to
 * today's widest (about 20 m).
 */
export const CAM_PRESETS = {
  a: { aim: 0.7, pitch: Math.atan2(7.4, 10.8), pitchMax: 0.82, cam: 1, zoom: [0.6, 1.6] },
  b: { aim: 1.05, pitch: 0.7, pitchMax: 0.95, cam: 0.75, zoom: [0.42, 2.0] },
  c: { aim: 1.05, pitch: 0.8, pitchMax: 1.05, cam: 0.56, zoom: [0.5, 2.6] },
  /**
   * David's pick (2026-12-04, the camera page): A, "a but very very slightly closer and angle it more forwards a lil
   * bit": 5% closer, tilted 2.5 deg flatter so more of the ground ahead shows; the zoom band the same multiple of the
   * (closer) distance, 7.5 to 19.9 m. Her body's camera (below), in production too once HER_BODY_DEFAULT is on.
   */
  her: { aim: 0.7, pitch: Math.atan2(7.4, 10.8) - (2.5 * Math.PI) / 180, pitchMax: 0.82, cam: 0.95, zoom: [0.6, 1.6] },
} as const;
const preset = q?.get("campreset");
/** The follow camera's preset: dev ?campreset=, else her pick whenever the player is on her body (herBody.ts), else today's. */
export const CAM_PRESET = preset && preset in CAM_PRESETS ? CAM_PRESETS[preset as keyof typeof CAM_PRESETS] : playerBody() ? CAM_PRESETS.her : null;
export const DEV_WORLD = num("world");
export const DEV_CAM = num("cam") * (CAM_PRESET?.cam ?? 1);
/** ?pitch=<rad> (round 5): the follow camera's default tilt (today 0.60); null when not set. */
export const DEV_PITCH = q?.get("pitch") ? num("pitch") : CAM_PRESET?.pitch ?? null;
/** The player's body scale in the world's own numbers. */
export const DEV_BODY_SCALE = 1 / DEV_WORLD;
/** The follow camera's reach (distance, look-ahead, look height) in the world's own numbers. */
export const DEV_CAM_SCALE = DEV_CAM / DEV_WORLD;
/** Where the follow camera looks over the feet, in the world's own numbers (today 0.7). */
export const DEV_AIM = CAM_PRESET ? CAM_PRESET.aim / DEV_WORLD : 0.7 * DEV_CAM_SCALE;
/**
 * The rooms' camera (interiorShared.tsx): its eye `up` over the floor and `back` behind you, looking at `aim` up and
 * `ahead` in front. Today 8.4 up and 7.2 back at 0.7 up and 1.2 ahead (11.4 m off, tilted 0.74); a preset refits it.
 */
export const ROOM_CAM = (() => {
  if (!CAM_PRESET) return { up: 8.4, back: 7.2, aim: 0.7, ahead: 1.2 };
  const p = CAM_PRESET, tilt = Math.max(Math.atan2(7.7, 8.4), p.pitch), d = Math.hypot(7.7, 8.4) * p.cam, ahead = 1.2 * p.cam;
  return { up: p.aim + Math.sin(tilt) * d, back: Math.cos(tilt) * d - ahead, aim: p.aim, ahead };
})();
