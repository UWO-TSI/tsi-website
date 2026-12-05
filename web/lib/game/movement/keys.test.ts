import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_ABILITY_KEYS, DEFAULT_MOVE_KEYS, abilityPreset, crouchKey, moveDefaults, presetAbilities, readAbilityKeys, readMoveKeys, readWheelKeys, remapAbility, remapMove, remapWheel } from "./keys";

const saved = new Map<string, string>();
beforeEach(() => { saved.clear(); vi.stubGlobal("localStorage", { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => { saved.set(k, v); } }); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("movement keys", () => {
  it("default to WASD, Space jump, Q dash, Shift sprint, crouch/slide; remap with swaps, refuse menu and ability keys, and persist", () => {
    expect(readMoveKeys()).toEqual({ forward: "w", left: "a", back: "s", right: "d", jump: " ", dash: "q", sprint: "shift", crouch: DEFAULT_MOVE_KEYS.crouch, lock: "y" });
    expect(remapMove(DEFAULT_MOVE_KEYS, "forward", "u")).toMatchObject({ ok: true, keys: { forward: "u" } });
    // The arrows turn the camera and V snaps it back (specs/camera-orbit.md): no movement key takes them.
    for (const key of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "v"]) expect(remapMove(DEFAULT_MOVE_KEYS, "forward", key)).toMatchObject({ ok: false });
    expect(remapMove(DEFAULT_MOVE_KEYS, "dash", " ")).toMatchObject({ ok: true, keys: { dash: " ", jump: "q" } });
    expect(readMoveKeys()).toMatchObject({ dash: " ", jump: "q" });
    expect(remapMove(DEFAULT_MOVE_KEYS, "dash", "e")).toMatchObject({ ok: false });
    expect(remapMove(DEFAULT_MOVE_KEYS, "dash", "1", ["1", "2", "3", "4", "r"])).toMatchObject({ ok: false });
    // Emotes (G) and put away (X) are fixed keys; the menu keys (account settings) are taken.
    for (const key of ["g", "x", "b", "l"]) expect(remapMove(DEFAULT_MOVE_KEYS, "sprint", key)).toMatchObject({ ok: false });
    saved.set("tsi.moveKeys.v1", JSON.stringify({ ...DEFAULT_MOVE_KEYS, sprint: "g" })); // saved before G was fixed
    expect(readMoveKeys().sprint).toBe("shift");
    saved.set("tsi.moveKeys.v1", JSON.stringify({ ...DEFAULT_MOVE_KEYS, jump: "w" })); // a clash: back to the defaults
    expect(readMoveKeys()).toEqual(DEFAULT_MOVE_KEYS);
  });
  it("puts the strafe lock on Y", () => {
    expect(DEFAULT_MOVE_KEYS.lock).toBe("y");
    expect(moveDefaults(true).lock).toBe("y");
  });
  it("crouch/slide is Ctrl on macOS and C elsewhere; only crouch can take Ctrl, and outside macOS it needs the fullscreen lock", () => {
    expect(moveDefaults(true).crouch).toBe("control");
    expect(moveDefaults(false).crouch).toBe("c");
    const mac = moveDefaults(true), other = moveDefaults(false);
    expect(remapMove(other, "crouch", "Control")).toMatchObject({ ok: true, keys: { crouch: "control" } });
    expect(remapMove(other, "jump", "Control")).toMatchObject({ ok: false });
    expect(remapMove(mac, "jump", "Control")).toMatchObject({ ok: false }); // a swap would put Ctrl on jump
    expect(remapMove(mac, "crouch", " ")).toMatchObject({ ok: false });
    expect(remapMove(mac, "crouch", "t")).toMatchObject({ ok: true, keys: { crouch: "t" } });
    saved.set("tsi.moveKeys.v1", JSON.stringify({ ...other, dash: "control" })); // never stored by a remap: refused on read
    expect(readMoveKeys().dash).toBe("q");
    // Ctrl bound outside macOS: C crouches until the keyboard is locked in fullscreen (none if C is taken).
    const ctrl = { ...other, crouch: "control" };
    expect(crouchKey(ctrl, false, false)).toBe("c");
    expect(crouchKey(ctrl, true, false)).toBe("control");
    expect(crouchKey(ctrl, false, true)).toBe("control");
    expect(crouchKey({ ...ctrl, dash: "c" }, false, false)).toBe("");
    expect(crouchKey(other, false, false)).toBe("c");
  });
  it("holds the tool wheel on Tab (row 279): remappable, and Tab stays the wheel's alone", () => {
    expect(readWheelKeys()).toEqual({ wheel: "tab", hud: "h", emote: "g" });
    expect(remapMove(DEFAULT_MOVE_KEYS, "sprint", "Tab")).toMatchObject({ ok: false });
    expect(remapWheel({ wheel: "tab", hud: "h", emote: "g" }, "wheel", "u")).toMatchObject({ ok: true, keys: { wheel: "u" } });
    expect(readWheelKeys().wheel).toBe("u");
    expect(remapMove(DEFAULT_MOVE_KEYS, "sprint", "u")).toMatchObject({ ok: false }); // the wheel has it now
    expect(remapWheel({ wheel: "u", hud: "h", emote: "g" }, "wheel", "Tab")).toMatchObject({ ok: true, keys: { wheel: "tab" } });
    for (const key of ["w", "1", "e", "b"]) expect(remapWheel({ wheel: "tab", hud: "h", emote: "g" }, "wheel", key)).toMatchObject({ ok: false });
    // The full HUD's key sits in the same map: taking it swaps the two.
    expect(remapWheel({ wheel: "tab", hud: "h", emote: "g" }, "hud", "Tab")).toMatchObject({ ok: true, keys: { hud: "tab", wheel: "h" } });
  });
  it("holds the emote wheel on G (specs/v1-drop.md §3): rebindable, and its key is nobody else's", () => {
    expect(readWheelKeys().emote).toBe("g");
    expect(remapWheel({ wheel: "tab", hud: "h", emote: "g" }, "emote", "u")).toMatchObject({ ok: true, keys: { emote: "u", wheel: "tab" } });
    expect(readWheelKeys().emote).toBe("u");
    expect(remapMove(DEFAULT_MOVE_KEYS, "sprint", "u")).toMatchObject({ ok: false }); // the emote wheel has it now
    expect(remapAbility(DEFAULT_ABILITY_KEYS, "slot1", "u")).toMatchObject({ ok: false });
    expect(remapWheel({ wheel: "tab", hud: "h", emote: "u" }, "emote", "G")).toMatchObject({ ok: true, keys: { emote: "g" } });
    for (const key of ["w", "1", "e"]) expect(remapWheel({ wheel: "tab", hud: "h", emote: "g" }, "emote", key)).toMatchObject({ ok: false });
  });
  it("puts the ability slots on Z X C V as a preset, where C isn't the crouch", () => {
    expect(abilityPreset(readAbilityKeys())).toBe("numbers");
    // Outside macOS C crouches by default: the preset is refused until crouch moves.
    const other = moveDefaults(false);
    saved.set("tsi.moveKeys.v1", JSON.stringify(other));
    expect(presetAbilities(DEFAULT_ABILITY_KEYS, "zxcv")).toMatchObject({ ok: false });
    expect(remapMove(other, "crouch", "u")).toMatchObject({ ok: true }); // T is the preset's key 5 (classes v2)
    expect(presetAbilities(DEFAULT_ABILITY_KEYS, "zxcv")).toMatchObject({ ok: true, keys: { slot1: "z", slot2: "x", slot3: "c", slot4: "v", slot5: "t", ult: "f", swap: "r" } });
    expect(abilityPreset(readAbilityKeys())).toBe("zxcv");
    expect(presetAbilities(readAbilityKeys(), "numbers")).toMatchObject({ ok: true, keys: { slot1: "1", slot4: "4" } });
    expect(abilityPreset({ ...DEFAULT_ABILITY_KEYS, slot2: "u" })).toBeNull();
  });
});
