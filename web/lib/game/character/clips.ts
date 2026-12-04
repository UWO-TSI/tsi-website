/**
 * Animation state machine (rows 111, 139, 140): which clip a character plays.
 * Priority: a one-shot in progress (emote, forage, attack...) > a held pose
 * (sit, study, sleep, fish hold, trace, defeat) > locomotion from speed.
 * Pure so it can be tested; Character.tsx drives the mixer with it.
 */
import type { Object3D } from "three";
import { CLIP_BY_NAME, VERB_BY_NAME } from "./look";
import { MOVE_TUNING, type MoveTuning } from "@/lib/game/movement/sim";
import type { WeaponKind } from "@/lib/game/combat/contract";
import type { FaceOverride } from "./face";
import type { FishingState } from "@/lib/game/fishingRig";
import { isVbClip, VB_CLIPS, type VbClip } from "@/lib/game/volleyball/clips";

type VillageClip = "Idle" | "Walk" | "Run" | "Jog" | "Sit" | "Study" | "Sleep" | "Fish" | "FishHold" | "Forage" | "Dig" | "Net" | "NetDown"
  | "Wave" | "Cheer" | "Laugh" | "Sad" | "Dance" | "AttackMelee" | "AttackBow" | "AttackCast" | "DodgeRoll" | "Hit" | "Defeat" | "Trace" | "Stretch"
  | "Jump" | "Air" | "AirFast" | "AirFlip" | "Fall" | "Land" | "LandHeavy" | "Roll" | "Mantle" | "Dash" | "Skid" | "Glide" | "RunStart" | "RunStopL" | "RunStopR"
  | "StrafeL" | "StrafeR" | "WalkBack" | "StrafeJogL" | "StrafeJogR" | "JogBack" | "DashL" | "DashR" | "DashB"
  | "CrouchIdle" | "CrouchWalk" | "Slide" | "SlideIn" | "SlideInDash" | "SlideUp" | "SlideJump" | "SlideStand" | "SlideBonk"
  // Residents' idles (specs/polish/living-village.md): a look round, a standing stretch, talking with someone.
  | "LookAround" | "StretchUp" | "Chat"
  // Holding things (specs/game-ui.md §2): arm poses laid over locomotion (Character.tsx), and eating a held snack.
  | "HoldRod" | "HoldTool" | "HoldShoulder" | "HoldFront" | "Eat"
  // The rod moment (specs/polish/fishing.md): the wind-up posed by the cast's power, the swing, the yank on the bite, the reel, the catch held up, and an epic one held overhead (Trophy).
  | "CastWindup" | "CastSwing" | "HookYank" | "Reel" | "ReelLose" | "HoldUp" | "Trophy"
  // Foraging and crafting (specs/polish/forage-craft-museum.md): picking something off the ground, shaking a tree,
  // striking a rock with the shovel, hammering at the workbench. Their contacts are the catalogue's `hits`.
  | "Pickup" | "Shake" | "Strike" | "Craft"
  // Her body's tool chains (lane body-2m page 6 round 4): a dig or strike again from her working stance, and the
  // tool put back on her shoulder once she's done (Character.tsx CHAINS).
  | "DigAgain" | "DigEnd" | "StrikeAgain" | "StrikeEnd"
  // The v1 emote wheel (specs/v1-drop.md §3): the ring's new one-shots, sitting on the ground (by the campfire, the hands
  // to the fire), and the eight dances and the campfire's stomp, each looping on whole bars of the shared beat.
  | "Clap" | "Bow" | "Shrug" | "SitGround" | "SitWarm" | DanceClip
  // The sushi bar's staff at work (build_clips.py `-- staff`, their own clip file: Character `clips`): slicing, making
  // nigiri, reaching across the counter.
  | "SushiSlice" | "SushiShape" | "SushiServe";
/** The dances (build_clips.py, v1 emotes and dances): loops on whole bars of 120 BPM, so the world clock's beat lines them up. */
export const DANCE_CLIPS = ["DanceBounce", "DanceSpin", "DanceShuffle", "DanceSway", "DanceWiggle", "DanceFlail", "DanceRobot", "DanceSprinkler", "DanceStomp", "Dance"] as const;
export type DanceClip = (typeof DANCE_CLIPS)[number];
/**
 * Clips held on a seat or on the ground (a bench, a study seat, a bed, the sand, the campfire ring), and the stomp
 * dance round the fire, which the ring carries round like a seat: the body is placed and posed, it never walks. A
 * remote holding one stands still on the wire's `lift` (drive.ts), and a one-shot plays over its upper body.
 */
export const SEAT_CLIPS: ReadonlySet<string> = new Set<string>(["Sit", "Study", "Stretch", "Sleep", "SitGround", "SitWarm", "DanceStomp"]);

/**
 * The verb library (classes v2, design sheet §1.8): sixteen shared verbs, each authored once per grip family in
 * build_clips.py (`-- verbs`), shipped in their own GLB (look.ts VERBS_URL) that only the ruins load. An ability names
 * a verb; the grip comes from the weapon in hand (`gripFor`), so `verbClip(verb, gripFor(type))` is the clip to play.
 */
export const VERBS = ["CastForward", "CastUp", "Slam", "Thrust", "Spin", "LeapStrike", "Throw", "Summon", "Channel", "Guard", "Kick", "Sweep",
  "Plant", "DrawShot", "QuickShot", "Backstep"] as const;
export const GRIPS = ["OneHand", "Staff", "Bow", "Pistol", "Fists", "Book", "Rifle"] as const;
export type Verb = (typeof VERBS)[number];
export type Grip = (typeof GRIPS)[number];
export type VerbClip = `${Verb}_${Grip}`;
/** Each grip's weapon held over locomotion (arms only, like HoldTool): `motion.hold`. */
export type HoldIdleClip = `HoldIdle_${Grip}`;
/** Per-subclass clips the family waves add (build_clips.py `@unique`): the ult and up to 3 unique ability clips. */
export type UniqueClip = `Ult_${string}` | `Unique_${string}`;
/** VbClip: the beach volleyball clips, their own file that only a match loads (lib/game/volleyball/clips.ts). */
export type ClipName = VillageClip | VerbClip | HoldIdleClip | UniqueClip | VbClip;

/** The grip family of a weapon type (lib/combat/weapons.ts WeaponType; signature types fall back to one hand). */
const GRIP_OF: Record<string, Grip> = { sword: "OneHand", shield: "OneHand", bow: "Bow", revolver: "Pistol", staff: "Staff", tome: "Book", fists: "Fists", totem: "Staff",
  // Classes v2 signature types: the Arcane wave's prism staff, the deck in one hand, the bone tome, the charm on bare fists;
  // the Rangers' recurve on the bow grip, the long rifle and the harpoon crossbow shouldered (Rifle), the revolver;
  // the Vanguard's sword and board, the two-handed hammer, wrapped fists, twin blades held like fists.
  "prism-staff": "Staff", "trick-deck": "OneHand", "bone-tome": "Book", "tooth-charm": "Fists",
  recurve: "Bow", rifle: "Rifle", harpoon: "Rifle", sixgun: "Pistol",
  aegis: "OneHand", warhammer: "Staff", handwraps: "Fists", tanto: "Fists",
  // The Warden wave's signature types: the seal gloves leave both hands free for the signs; the three staffs.
  "seal-gloves": "Fists", "totem-staff": "Staff", "living-staff": "Staff", "sunstone-staff": "Staff" };
export const gripFor = (weaponType: string): Grip => GRIP_OF[weaponType] ?? "OneHand";
export const verbClip = (verb: Verb, grip: Grip): VerbClip => `${verb}_${grip}`;
export const holdIdle = (grip: Grip): HoldIdleClip => `HoldIdle_${grip}`;
/** The verb library's entry for a clip (length, impact phase, upper-body, hand), or null for a village clip. */
export const verbInfo = (name: string) => VERB_BY_NAME.get(name) ?? null;
/** The socket a grip holds its weapon in: the bow and the pistol sit in the left hand, the book is held in the left while the right casts. */
export const GRIP_HAND: Record<Grip, "L" | "R"> = { OneHand: "R", Staff: "R", Bow: "L", Pistol: "L", Fists: "R", Book: "L", Rifle: "R" };
const isVerb = (name: string): name is VerbClip => VERB_BY_NAME.has(name) && !name.startsWith("HoldIdle_");

/**
 * Overlay layers (Character.tsx): which bone tracks a layer drives. "upper": the spine up (spine, neck, head, both
 * arms), a cast or shot over a run or a slide; "arms": both arms (a two-handed hold); "rightArm": a tool's hold. Today's
 * body's bones (Mixamo's) or the model body's (R15: UpperTorso, Spine, Chest, the clavicles; ModelBody.tsx).
 */
export type Layer = "upper" | "arms" | "rightArm";
const LAYER_BONES: Record<Layer, RegExp> = {
  upper: /^(mixamorig(Spine|Spine1|Spine2|Neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand))|UpperTorso|Spine|Chest|Head|(Left|Right)(Clavicle|UpperArm|LowerArm|Hand))\.quaternion$/,
  arms: /^(mixamorig(Left|Right)(Shoulder|Arm|ForeArm|Hand)|(Left|Right)(Clavicle|UpperArm|LowerArm|Hand))\.quaternion$/,
  rightArm: /^(mixamorigRight(Shoulder|Arm|ForeArm|Hand)|Right(Clavicle|UpperArm|LowerArm|Hand))\.quaternion$/,
};
export const layerTrack = (layer: Layer, track: string) => LAYER_BONES[layer].test(track);
/** The arm hold a clip lays: a tool's is the right arm; holding in front and the grips' hold idles take both. */
export const holdLayer = (clip: ClipName): Layer => (clip === "HoldFront" || clip.startsWith("HoldIdle_") ? "arms" : "rightArm");
/** An upper-body one-shot's weight at `t` of `length` s: in over `fadeIn`, out over the last `fadeOut`. */
export function layerWeight(t: number, length: number, fadeIn = 0.05, fadeOut = 0.1): number {
  if (t < 0 || t >= length) return 0;
  return Math.min(1, t / fadeIn, (length - t) / fadeOut);
}

/**
 * The transition table (specs/movement-feel.md §5): crossfade seconds for every pair of clips. Each clip belongs to a
 * family and `FAMILY_FADE` gives every family pair its time; `FADES` overrides the pairs that matter one by one. A
 * landing cuts into a fall in a few hundredths (it interrupts it cleanly); run, slide, slide-jump, air and land-slide
 * hand over as fast; sitting down, lying down and getting up ease; a hit is immediate.
 */
type Family = "loco" | "air" | "land" | "move" | "seat" | "act" | "combat" | "ability";
const FAMILY: Record<VillageClip, Family> = {
  Idle: "loco", Walk: "loco", Run: "loco", Jog: "loco", CrouchIdle: "loco", CrouchWalk: "loco", RunStart: "loco", RunStopL: "loco", RunStopR: "loco",
  StrafeL: "loco", StrafeR: "loco", WalkBack: "loco", StrafeJogL: "loco", StrafeJogR: "loco", JogBack: "loco",
  Jump: "air", Air: "air", AirFast: "air", AirFlip: "air", Fall: "air", Glide: "air", SlideJump: "air",
  Land: "land", LandHeavy: "land", Roll: "land", Mantle: "land",
  Dash: "move", DashL: "move", DashR: "move", DashB: "move", Skid: "move", DodgeRoll: "move", Slide: "move", SlideIn: "move", SlideInDash: "move", SlideUp: "move", SlideStand: "move", SlideBonk: "move",
  Sit: "seat", Study: "seat", Stretch: "seat", Sleep: "seat", SitGround: "seat", SitWarm: "seat",
  Fish: "act", FishHold: "act", Forage: "act", Dig: "act", Net: "act", NetDown: "act", Wave: "act", Cheer: "act", Laugh: "act", Sad: "act", Dance: "act", Trace: "act",
  LookAround: "act", StretchUp: "act", Chat: "act", Eat: "act", Pickup: "act", Shake: "act", Strike: "act", Craft: "act", DigAgain: "act", DigEnd: "act", StrikeAgain: "act", StrikeEnd: "act",
  CastWindup: "act", CastSwing: "act", HookYank: "act", Reel: "act", ReelLose: "act", HoldUp: "act", Trophy: "act",
  Clap: "act", Bow: "act", Shrug: "act", DanceBounce: "act", DanceSpin: "act", DanceShuffle: "act", DanceSway: "act", DanceWiggle: "act",
  DanceFlail: "act", DanceRobot: "act", DanceSprinkler: "act", DanceStomp: "act", SushiSlice: "act", SushiShape: "act", SushiServe: "act",
  HoldRod: "loco", HoldTool: "loco", HoldShoulder: "loco", HoldFront: "loco",
  AttackMelee: "combat", AttackBow: "combat", AttackCast: "combat", Hit: "combat", Defeat: "combat",
};
/**
 * From a family (row) into a family (column). The verbs are "ability" (design sheet §1.8's combat row): into one from
 * anything in 0.05 s, out of one to locomotion in 0.1 s; a hit stays immediate (`crossfade`). The legacy attack clips
 * keep their "combat" numbers.
 */
const FAMILY_FADE: Readonly<Record<Family, Readonly<Record<Family, number>>>> = {
  loco: { loco: 0.16, air: 0.05, land: 0.05, move: 0.05, seat: 0.25, act: 0.15, combat: 0.08, ability: 0.05 },
  air: { loco: 0.1, air: 0.06, land: 0.04, move: 0.05, seat: 0.25, act: 0.15, combat: 0.08, ability: 0.05 },
  land: { loco: 0.12, air: 0.05, land: 0.06, move: 0.05, seat: 0.25, act: 0.15, combat: 0.08, ability: 0.05 },
  move: { loco: 0.1, air: 0.04, land: 0.05, move: 0.05, seat: 0.25, act: 0.15, combat: 0.08, ability: 0.05 },
  seat: { loco: 0.22, air: 0.1, land: 0.1, move: 0.08, seat: 0.3, act: 0.2, combat: 0.1, ability: 0.05 },
  act: { loco: 0.18, air: 0.08, land: 0.08, move: 0.06, seat: 0.25, act: 0.16, combat: 0.08, ability: 0.05 },
  combat: { loco: 0.14, air: 0.06, land: 0.06, move: 0.05, seat: 0.25, act: 0.15, combat: 0.06, ability: 0.05 },
  ability: { loco: 0.1, air: 0.06, land: 0.06, move: 0.05, seat: 0.25, act: 0.15, combat: 0.06, ability: 0.05 },
};
/** A volleyball one-shot cuts in like a verb (a touch is on the beat); its stance and shuffle are locomotion. */
const familyOf = (clip: ClipName): Family => (isVerb(clip) ? "ability" : clip.startsWith("HoldIdle_") ? "loco"
  : isVbClip(clip) ? (VB_CLIPS[clip].loop ? "loco" : "ability") : FAMILY[clip as VillageClip]);
const FADES: Readonly<Record<string, number>> = {
  // Locomotion among itself: the walk and the run cross in step (`matchPhase`), the crouch eases.
  "Idle>Walk": 0.2, "Walk>Idle": 0.2, "Walk>Run": 0.15, "Run>Walk": 0.15, "Idle>Run": 0.12, "Run>Idle": 0.16,
  "Walk>Jog": 0.15, "Jog>Walk": 0.15, "Jog>Run": 0.15, "Run>Jog": 0.18, "Idle>Jog": 0.12, "Jog>Idle": 0.16,
  // Her sprint start and stop (ClipRig transition): into the start from standing, out of it onto Jog's first frame (the same pose); the brake off the jog, or off the sprint over a longer blend (the sprint's split is further from the brake's first pose); the settle onto Idle's first frame.
  "Idle>RunStart": 0.06, "RunStart>Jog": 0.03, "Jog>RunStopL": 0.08, "Jog>RunStopR": 0.08, "Run>RunStopL": 0.12, "Run>RunStopR": 0.12, "RunStopL>Idle": 0.1, "RunStopR>Idle": 0.1,
  "Fall>Land": 0.04, "Fall>LandHeavy": 0.04, "Fall>Roll": 0.04, "Air>Land": 0.04, "Air>LandHeavy": 0.04, "Air>Roll": 0.04, "Air>Fall": 0.12, "Fall>Air": 0.08,
  "Jump>Air": 0.03, "Mantle>Idle": 0.1, "Mantle>Walk": 0.08, "Mantle>Run": 0.08, "Skid>Run": 0.06, "Skid>Walk": 0.08, "Dash>Idle": 0.14,
  "Glide>Land": 0.08, "Glide>Fall": 0.1, "Air>Glide": 0.08, "Fall>Glide": 0.08,
  "Defeat>Idle": 0.3, "Sleep>Idle": 0.3, "Idle>Sleep": 0.3,
  "Run>SlideIn": 0.05, "Walk>SlideIn": 0.06, "Dash>SlideInDash": 0.03, "Air>SlideInDash": 0.05, "Fall>SlideInDash": 0.06, "Jump>SlideInDash": 0.05,
  "SlideIn>Slide": 0.04, "SlideInDash>Slide": 0.04, "Air>Slide": 0.08, "Slide>Dash": 0.04,
  "Slide>SlideJump": 0.03, "SlideIn>SlideJump": 0.03, "SlideInDash>SlideJump": 0.03, "SlideJump>Air": 0.03,
  "Slide>SlideUp": 0.04, "SlideUp>Run": 0.08, "SlideUp>Walk": 0.12, "SlideUp>Idle": 0.14,
  "Slide>SlideStand": 0.05, "SlideStand>CrouchIdle": 0.06, "SlideStand>CrouchWalk": 0.1,
  "Slide>SlideBonk": 0.03, "SlideBonk>Idle": 0.12, "SlideBonk>CrouchIdle": 0.12, "SlideBonk>Walk": 0.14,
  "Idle>CrouchIdle": 0.18, "CrouchIdle>Idle": 0.18, "Walk>CrouchWalk": 0.14, "CrouchWalk>Walk": 0.14, "Run>CrouchWalk": 0.12,
  "CrouchIdle>CrouchWalk": 0.12, "CrouchWalk>CrouchIdle": 0.15, "Idle>CrouchWalk": 0.15, "CrouchWalk>Idle": 0.15, "Walk>CrouchIdle": 0.15, "CrouchIdle>Walk": 0.15,
  // The rod moment: the swing leaves the wind-up at once, the yank cuts into the wait; the catch is lifted, an escape slumps.
  "CastWindup>CastSwing": 0.06, "FishHold>HookYank": 0.05, "Reel>HookYank": 0.05, "Reel>HoldUp": 0.3, "Reel>Cheer": 0.14, "HoldUp>Cheer": 0.2, "Reel>Trophy": 0.3, "Trophy>Cheer": 0.2,
  "Reel>Sad": 0.2, "FishHold>Sad": 0.2, "CastSwing>Sad": 0.2,
  // Her tool chains join pose to pose (each work clip ends where the next starts): only a breath of blend.
  "Dig>DigAgain": 0.03, "DigAgain>DigAgain": 0.03, "Dig>DigEnd": 0.03, "DigAgain>DigEnd": 0.03, "DigEnd>DigAgain": 0.1,
  "Strike>StrikeAgain": 0.03, "StrikeAgain>StrikeAgain": 0.03, "Strike>StrikeEnd": 0.03, "StrikeAgain>StrikeEnd": 0.03, "StrikeEnd>StrikeAgain": 0.1,
};
export function crossfade(from: ClipName | null, to: ClipName): number {
  if (!from) return 0.16;
  if (to === "Hit") return 0.04; // a hit lands now
  return FADES[`${from}>${to}`] ?? FAMILY_FADE[familyOf(from)][familyOf(to)];
}

/** Locomotion loops that cross into each other in step: the next one starts with the same foot coming down. */
const STEPPED = new Set<ClipName>(["Walk", "Run", "Jog", "CrouchWalk"]);
/** Contacts for clips only her body has (not in the catalogue): Raiden's run (HerRaiden), shifted so the left foot is down at 0; the right comes down at 0.48. */
const HER_CONTACTS: Partial<Record<ClipName, readonly number[]>> = { Jog: [0, 0.48] };
/** A clip's foot contacts (phase 0..1): the catalogue's, else hers. */
export const contactsOf = (clip: ClipName): readonly number[] | undefined => CLIP_BY_NAME.get(clip)?.contacts ?? HER_CONTACTS[clip];
/**
 * Stride matching across loops: where `to` should start when `from` was at `phase`, so the same foot is at the same
 * point of its step (both loops' measured contacts: left foot down, half a cycle later the right). Null: start at 0.
 */
export function matchPhase(from: ClipName | null, phase: number, to: ClipName): number | null {
  if (!from || from === to || !STEPPED.has(from) || !STEPPED.has(to)) return null;
  const a = contactsOf(from), b = contactsOf(to);
  if (!a?.length || !b?.length) return null;
  return (((b[0] + phase - a[0]) % 1) + 1) % 1;
}

/**
 * What the world asks of a character each frame. `speed` is ground speed in
 * world units/s; `pose` is a held clip (null = free); `play` is a one-shot
 * request that the character consumes (sets back to null) when it starts;
 * `move` is a movement state (in the air, skidding) that holds over locomotion.
 */
export interface CharacterMotion { speed: number; yaw: number; lift: number; pose?: ClipName | null; play?: ClipName | null; move?: ClipName | null;
  /** Animation clock rate (slow motion in /lab/move; 1 when unset). */
  rate?: number;
  /** End the running one-shot now (a landing cuts a short hop's Jump); the character clears it. */
  stop?: boolean;
  /** Seconds of talking left (a chat or speech bubble): the mouth moves until it runs out; the character counts it down. */
  talk?: number;
  /** A forced face (dialogue portraits, the avatar bench): expression, eye frame or mouth cell. */
  face?: FaceOverride | null;
  /** The leaf glider in the right hand (specs/glider.md): its size, 0 furled (hidden) to 1 open, a little over 1 as it pops open. */
  leaf?: number;
  /**
   * The Air clip's pose while `move` is "Air": 0 take-off, 0.5 the apex tuck, 1 reaching for the ground (airPhase). A
   * held volleyball one-shot (`move` vb_spike_jump) is posed by it too, as a fraction of the clip.
   */
  air?: number;
  /** Any other clip posed by a phase (catalogue `scrub`), 0..1: CastWindup by the cast's power. */
  scrub?: number;
  /** The avatar bench only (/lab/avatar ?sheet=fit): the held pose (`pose`) stands still at this phase, 0..1. */
  freeze?: number;
  /** Timing scale for the held pose (`pose`), while set: the reel cranks faster while it's held. */
  poseRate?: number;
  /** This avatar's cast (lib/game/fishingRig.ts): its rod's bobber, line and catch draw from it, on this avatar. */
  fishing?: FishingState | null;
  /** Foot contacts so far (the character counts them up as Walk or Run passes each foot's contact) and the last foot, 0 left 1 right. */
  steps?: number; foot?: number;
  /** An upper-body one-shot (a cast or a shot over a run, a slide or a jump): the spine up plays it over whatever the body plays; consumed like `play`. */
  upper?: ClipName | null;
  /** Timing scale for the next one-shot (`play` or `upper`), consumed with it: an ability speeds a verb up or slows it down. */
  playRate?: number;
  /** An arm hold laid over locomotion (a grip's HoldIdle_*), while set; a held tool's own hold wins. */
  hold?: ClipName | null;
  /** The weapon in hand, written by the character (null when none): its grip at the model origin, its tip along +Y (ribbon trails). */
  weaponModel?: Object3D | null;
  /** Ask for an afterimage of this frame's pose (a dash); the character clears it. */
  ghost?: boolean;
  /** This character leaves afterimages (the player): they are made and compiled up front, so the first dash never hitches. */
  afterimages?: boolean;
  /** How solid it draws (1 solid; classes v2: Escape Rabbits turns you translucent). */
  fade?: number;
  /**
   * Another player's (Character `remote`): what they hold casts a sun shadow this frame. The remote driver sets it for
   * a Full player within HELD_SHADOW_RANGE of you (net/drive.ts); unset, it casts none. Yours always cast.
   */
  itemShadow?: boolean;
  /**
   * The shared dance clock (world seconds) while this character dances in a group (lib/game/danceSync.ts): its looping
   * pose eases onto that clock's phase, so everyone in the group is on one beat. Null or unset: it plays freely.
   */
  beat?: number | null;
  /** The sprint held while steering on the ground (PlayerAvatar): her body's sprint start (ClipRig, RunStart). */
  sprint?: boolean;
  /** Her start or stop is playing (ModelBody): the clip carries its own weight, so the start and stop leans (PlayerAvatar, ModelBody) hold off. */
  authored?: boolean;
  /** The strafe lock is on (PlayerAvatar, lib/game/movement/strafe.ts): gaits and the dash play the clip for her travel against her facing, where her body has it. */
  strafe?: boolean;
  /** Her travel's yaw (atan2 of the velocity), her facing when standing. */
  heading?: number }

export const isLoop = (clip: ClipName) => (isVbClip(clip) ? VB_CLIPS[clip] : CLIP_BY_NAME.get(clip) ?? VERB_BY_NAME.get(clip))?.loop ?? true;

/**
 * Her gaits (ClipRig.gaits, ModelBody): walk, Shift's jog and the sprint's own speed (m/s). With them her body jogs
 * above the walk and the jog's geometric mean and sprints above the jog and the sprint's, keeping each gait a little
 * below where it starts (no flicker), so each clip plays within about 1.4 times its own rate either side.
 */
export type HerGaits = { walk: number; jog: number; sprint: number };
export function locomotion(speed: number, walkSpeed: number, current?: ClipName | null, gaits?: HerGaits | null): "Idle" | "Walk" | "Jog" | "Run" {
  if (speed < 0.08) return "Idle";
  if (!gaits) return speed > walkSpeed * (current === "Run" ? 1.15 : 1.25) ? "Run" : "Walk";
  if (speed > Math.sqrt(gaits.jog * gaits.sprint) * (current === "Run" ? 0.92 : 1)) return "Run";
  return speed > Math.sqrt(gaits.walk * gaits.jog) * (current === "Run" || current === "Jog" ? 0.9 : 1) ? "Jog" : "Walk";
}
/**
 * Playback rate: each loop's cadence follows ground speed in proportion, from a slow amble up (the walk no longer
 * treads in place below a third of its pace). The feet still slide at full speed: a 1.36u character walking 7.4u/s
 * would need about 23 steps a second to plant them (specs/movement-feel.md, stride matching).
 */
export function tempo(clip: ClipName, speed: number, walkSpeed: number): number {
  if (clip === "Walk") return Math.min(1.6, Math.max(0.15, speed / walkSpeed));
  if (clip === "CrouchWalk") return Math.min(1.6, Math.max(0.4, speed / (walkSpeed * (MOVE_TUNING.sneakSpeed / MOVE_TUNING.walkSpeed))));
  if (clip === "Run") return Math.min(1.4, Math.max(0.6, speed / (walkSpeed * 1.85)));
  return 1;
}

/**
 * Her sprint start (HerLoco RunStart, lane movement): the game's speed t s after the sprint is pressed from standing
 * (sim.ts on the ground: up to a walk at groundResponse, then building to the sprint over sprintBuild). RunStart is
 * authored on it; HerLoco's `startX` keeps the same numbers.
 */
export function startSpeed(t: number, m: MoveTuning = MOVE_TUNING): number {
  const t1 = Math.log(50) / m.groundResponse; // the speed reaches 0.98 of a walk
  if (t <= t1) return m.walkSpeed * (1 - Math.exp(-m.groundResponse * t));
  return Math.min(m.sprintSpeed, 0.98 * m.walkSpeed + ((m.sprintSpeed - m.walkSpeed) / Math.max(0.05, m.sprintBuild)) * (t - t1));
}
/** RunStart's rate `t` s into it: the game's speed over the speed it was authored at there, so a planted foot holds. */
export const startRate = (speed: number, t: number, m: MoveTuning = MOVE_TUNING) => Math.min(2, Math.max(0.5, speed / Math.max(1, startSpeed(t, m))));
/** Where RunStopL/R pick up a stop at `speed` (s into them): authored for a release at `from` (her jog), the speed falling by e^(-stopResponse t). */
export const stopFrom = (speed: number, from: number = MOVE_TUNING.sprintSpeed) => Math.min(0.2, Math.max(0, Math.log(from / Math.max(0.1, speed)) / MOVE_TUNING.stopResponse));
/** The foot that brakes: the one nearest its contact (every gait of hers puts the left foot down at 0 and the right at about 0.5). */
export const brakeFoot = (phase: number): "RunStopL" | "RunStopR" => (phase >= 0.75 || phase < 0.25 ? "RunStopL" : "RunStopR");

/**
 * The contact a loop's playhead passed going from phase `from` to `to` this frame (wrapping past 1), as its index in
 * `contacts`, or -1. Two in one frame (a long hitch) report the later one.
 */
export function contactCrossed(contacts: readonly number[] | undefined, from: number, to: number): number {
  if (!contacts || from === to) return -1;
  let hit = -1, best = -1;
  for (let i = 0; i < contacts.length; i++) {
    const c = contacts[i], past = to >= from ? c > from && c <= to : c > from || c <= to;
    // How far past it the playhead is now: the smallest is the latest crossing.
    const ago = past ? (to - c + 1) % 1 : -1;
    if (past && (best < 0 || ago < best)) { best = ago; hit = i; }
  }
  return hit;
}

/**
 * The Air pose for a vertical speed (specs/movement-feel.md): rising from the take-off (0) to the apex tuck (0.5) as
 * `vy` falls from the take-off speed `vy0` to 0, then on to reaching for the ground (1) as the fall reaches `vy0`.
 * Walking off an edge starts past the tuck (`jumped` false), at the early fall.
 */
export function airPhase(vy: number, vy0: number, jumped: boolean): number {
  const v = Math.max(0.1, vy0);
  if (vy > 0) return jumped ? 0.5 * (1 - Math.min(1, vy / v)) : 0.75;
  return Math.min(1, (jumped ? 0.5 : 0.75) + (jumped ? 0.5 : 0.25) * Math.min(1, -vy / v));
}

/** One-shot (if still running) > movement state > held pose > locomotion. A pose is dropped the moment the character moves. */
export function resolveClip(s: { speed: number; walkSpeed: number; pose: ClipName | null; oneShot: ClipName | null; move?: ClipName | null; current?: ClipName | null; gaits?: HerGaits | null }): ClipName {
  if (s.oneShot) return s.oneShot;
  if (s.move) return s.move;
  if (s.pose && s.speed < 0.08) return s.pose;
  return locomotion(s.speed, s.walkSpeed, s.current, s.gaits);
}

/** Emote menu keys (content EmoteType.animation_key) → clips. "sit" has no clip: Sit needs a seat (tsi:sit). */
export const EMOTE_CLIPS: Record<string, ClipName> = { wave: "Wave", dance: "Dance", laugh: "Laugh", cheer: "Cheer", sad: "Sad", point: "Wave" };

export const ATTACK_CLIP: Record<WeaponKind, ClipName> = { melee: "AttackMelee", bow: "AttackBow", staff: "AttackCast", summon: "AttackCast" };
/** Which hand holds each weapon kind (clip catalogue `hand`); the bow sits in the left. */
export const WEAPON_HAND: Record<WeaponKind, "L" | "R"> = { melee: "R", bow: "L", staff: "R", summon: "R" };

export type CombatView = { alive: boolean; dodgeAge: number | null; hurt: number; attackCd: number };
/**
 * Encounter state → clip request, from the combat runtime's player fields
 * (lib/game/combat/runtime.ts). Attacks, dodges and hits are rising edges
 * against last frame's copy, so each fires its one-shot once.
 */
export function combatClip(p: CombatView, prev: CombatView, casting: boolean, kind: WeaponKind): { pose: ClipName | null; play: ClipName | null } {
  if (!p.alive) return { pose: "Defeat", play: null }; // a non-looping pose plays once and holds its last frame
  const pose = casting ? "Trace" : null;
  if (p.dodgeAge !== null && prev.dodgeAge === null) return { pose, play: "DodgeRoll" };
  if (p.attackCd > prev.attackCd + 1e-6) return { pose, play: ATTACK_CLIP[kind] };
  if (p.hurt > prev.hurt + 1e-6) return { pose, play: "Hit" };
  return { pose, play: null };
}

/** Ruling 18: seat clips are authored on a generic seat; lift the character so it lands on this furniture's seat (heights in world units). */
export function seatLift(clip: ClipName, seatHeight: number, scale: number): number {
  return seatHeight - (CLIP_BY_NAME.get(clip)?.seatHeight ?? 0) * scale;
}
