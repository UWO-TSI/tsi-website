/**
 * Dev only (lane character-run round 2): a prototype of a bigger world round a 2.0 m body, and a closer camera.
 *   ?world=<f>  the world drawn f times bigger round the player (1.5, 1.75, 2.0)
 *   ?cam=<c>    the follow camera's distance, look-ahead and look height times c (1 = today, 0.7 = closer)
 *   ?pitch=<r>  the follow camera's default tilt in radians (today 0.60); the tilt band opens up to fit it
 * Done as its exact visual equivalent: the world keeps its numbers and the player's body and the follow camera shrink
 * by 1/f instead, so ground, walls, doors, prompts and residents agree with no change to sampling. Production: 1 and 1.
 * Not scaled (a real rescale would): her speeds, jump and collision radius, fog, shadow and LOD distances.
 */
const q = process.env.NODE_ENV !== "production" && typeof location !== "undefined" ? new URLSearchParams(location.search) : null;
const num = (k: string) => { const v = Number(q?.get(k)); return v > 0 ? v : 1; };
export const DEV_WORLD = num("world");
export const DEV_CAM = num("cam");
/** ?pitch=<rad> (round 5): the follow camera's default tilt (today 0.60); null when not set. */
export const DEV_PITCH = q?.get("pitch") ? num("pitch") : null;
/** The player's body scale in the world's own numbers. */
export const DEV_BODY_SCALE = 1 / DEV_WORLD;
/** The follow camera's reach (distance, look-ahead, look height) in the world's own numbers. */
export const DEV_CAM_SCALE = DEV_CAM / DEV_WORLD;
