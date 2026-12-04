import { beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { BATCH2_PRICES, CUSTOM_HAIR_REF, DEFAULT_LOOK, DYE_HAIR, FACE, FREE_HAIR, PARTS, STARTER_PARTS, customHairUnlocked, dyeRef, faceRef, lookRefs, randomLook, seeded, wear } from "@/lib/game/character/look";
import { CATALOGUE as PIECES, EVENT_PIECE_IDS } from "@/lib/homes/catalogue";
import { CRAFTED_ITEMS, RECIPES } from "@/lib/crafting/recipes";
import { memoryCraftingStore } from "@/lib/crafting/memoryStore";
import { craft, learnFromQuest } from "@/lib/crafting/service";
import { defaultLayout, type HomeLayoutDoc } from "@/lib/homes/layout";
import { memoryHomesStore } from "@/lib/homes-sync/memoryStore";
import { CATALOGUE, COLOUR_WHEEL_ITEM, EVENT_ITEMS, OWNERSHIP_ITEMS, STARTER_REFS, WARDROBE_B2_ITEMS } from "./catalogue";
import { memoryEconomyStore } from "./memoryStore";
import { seedItems } from "./rules";
import { buy, getInventory, ownedRefs } from "./service";

const A = "00000000-0000-4000-8000-0000000000aa";
const noon = new Date("2026-09-24T16:00:00Z");
const mock = vi.hoisted(() => ({ eco: null as unknown, ctx: null as unknown, userWrites: [] as unknown[], adminWrites: [] as unknown[],
  profile: { membership: "member", is_active: true } as { membership: string; is_active: boolean } }));
vi.mock("@/lib/wallet/supabaseStore", () => ({ supabaseEconomyStore: () => mock.eco }));
// Homes open (drop 4): furniture and finishes are on sale (lib/wallet/rules.ts isOnSale).
vi.mock("@/lib/game/drops", async (original) => { const d = await original<typeof import("@/lib/game/drops")>(); return { ...d, DROPS: { ...d.DROPS, homeIsland: true } }; });
vi.mock("@/lib/server/memberContext", async (original) => ({ ...(await original<typeof import("@/lib/server/memberContext")>()), withStore: async () => mock.ctx }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: A } } }) },
    from: () => ({ update: (u: unknown) => ({ eq: async () => (mock.userWrites.push(u), { error: null }) }) }),
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      update: (u: unknown) => ({ eq: async () => (mock.adminWrites.push(u), { error: null }) }),
      select: () => ({ eq: () => ({ single: async () => ({ data: { id: A }, error: null }), maybeSingle: async () => ({ data: mock.profile, error: null }) }) }),
    }),
  }),
}));

import { PATCH as patchProfile } from "../../app/api/profile/route";
import { PUT as putLayout } from "../../app/api/homes/layout/route";

let eco: ReturnType<typeof memoryEconomyStore>;
let homes: ReturnType<typeof memoryHomesStore>;
const slug = (s: string) => eco.items.find((i) => i.slug === s)!.id;
const saveLook = (look: unknown) => patchProfile(new Request("http://x/api/profile", { method: "PATCH", body: JSON.stringify({ avatar_config: { look } }) }));
let saves = 0;
const saveLayout = (layout: HomeLayoutDoc, base_revision = 0) =>
  putLayout(new Request("http://x/api/homes/layout", { method: "PUT", body: JSON.stringify({ layout, base_revision, save_key: `save-key-${++saves}` }) }));
const withPiece = (doc: HomeLayoutDoc, piece: string, cell: [number, number]): HomeLayoutDoc =>
  ({ ...doc, rooms: [{ ...doc.rooms[0], items: [...doc.rooms[0].items, { uid: `${piece}-${cell}`, piece, cell, rot: 0 }] }] });

beforeEach(() => {
  eco = memoryEconomyStore(() => noon);
  homes = memoryHomesStore();
  mock.eco = eco.store;
  mock.ctx = { userId: A, tier: 4, now: noon, store: { homes: homes.store, economy: eco.store } };
  mock.userWrites.length = 0;
  mock.adminWrites.length = 0;
  mock.profile = { membership: "member", is_active: true };
});

describe("ownership catalogue", () => {
  it("sells every wearable part, the six dyes and every homes piece; starter clothes are only granted", () => {
    const items = seedItems();
    const byRef = (ref: string) => items.filter((i) => i.catalogue_ref === ref);
    for (const p of PARTS.filter((x) => x.slot !== "bangs" && x.slot !== "back" && !x.variantOf)) {
      if (p.item) { // crafted wearables: owning the crafted item unlocks the part; never sold as a wear- row
        expect([...CATALOGUE, ...CRAFTED_ITEMS].filter((c) => c.catalogue_ref === p.id).map((c) => c.slug), p.id).toEqual([p.item]);
        expect(byRef(p.id).filter((i) => i.active), p.id).toHaveLength(0);
        continue;
      }
      if (p.event) { // event costumes (the traditions calendar): free while their tradition runs, never a shop row
        expect(byRef(p.id), p.id).toHaveLength(0);
        continue;
      }
      if (p.key) continue; // wardrobe batch 2: sold at David's price or free (below)
      if (p.grantedBy) { expect(byRef(p.id), p.id).toHaveLength(0); continue; } // row 314: #22's hat comes with the hair
      expect(byRef(p.id), p.id).toHaveLength(1);
      expect(byRef(p.id)[0].active, p.id).toBe(!STARTER_PARTS.includes(p.id));
    }
    // every crafted outfit or accessory has a wearable part
    const crafted = [...CATALOGUE, ...CRAFTED_ITEMS].filter((c) => (c.category === "outfit" || c.category === "accessory") && RECIPES.some((r) => r.output.key === c.slug));
    expect(crafted.map((c) => c.slug).sort()).toEqual(PARTS.flatMap((p) => p.item ?? []).sort());
    for (const h of DYE_HAIR) expect(byRef(`hair:${h}`)[0]?.active, `dye ${h}`).toBe(true);
    for (const h of FREE_HAIR) expect(byRef(`hair:${h}`), `free ${h}`).toHaveLength(0);
    expect(items.filter((i) => i.category === "hair" && i.active && i.catalogue_ref?.startsWith("hair:"))).toHaveLength(6);
    // Seasonal event furniture is only given by its event, never sold.
    for (const p of PIECES) expect(byRef(p.id).filter((i) => i.category === "furniture" && i.active), p.id).toHaveLength(EVENT_PIECE_IDS.has(p.id) ? 0 : 1);
    expect(EVENT_ITEMS.map((c) => c.catalogue_ref).sort()).toEqual([...EVENT_PIECE_IDS].sort());
    for (const ref of STARTER_REFS.keys()) expect(byRef(ref), ref).toHaveLength(1);
    expect([...STARTER_REFS.values()].filter((_, i) => i >= STARTER_PARTS.length).reduce((a, b) => a + b, 0)).toBe(14); // 4 home pieces + the 10-piece pack
  });
  it("never reads as money (the SQL seeds: lib/seedMigrations.ts)", () => {
    expect(JSON.stringify([...CATALOGUE, ...OWNERSHIP_ITEMS, ...EVENT_ITEMS])).not.toMatch(/\$|CAD|dollar|USD|≈/i);
  });
  it("the creator's random look uses only starters and free colours", () => {
    const starters = new Set(STARTER_PARTS);
    for (let i = 0; i < 100; i++) {
      const look = randomLook(seeded(i), starters);
      expect(FREE_HAIR).toContain(look.hair);
      for (const id of [look.top, look.bottom, look.onepiece, look.shoes, ...Object.values(look.acc)]) if (id) expect(starters.has(id.replace(/_hood$/, "")), id).toBe(true);
    }
  });
});

describe("free starters", () => {
  it("are granted exactly once per account under retries", async () => {
    const results = await Promise.all([getInventory(eco.store, A), getInventory(eco.store, A), ownedRefs(eco.store, A), eco.store.grantStarters(A)]);
    expect(results.every((r) => !("ok" in r) || r.ok)).toBe(true);
    const owned = await ownedRefs(eco.store, A);
    expect(owned.ok && owned.data).toEqual(new Map(STARTER_REFS));
    expect(await eco.store.grantStarters(A)).toEqual({ granted: false });
    // A bought lamp adds to the starter one; a later grant call never tops it up.
    eco.fund(A, 1000);
    await buy(eco.store, A, { item_id: slug("furn-floor-lamp"), qty: 1, idempotency_key: "buy-lamp-1" }, noon);
    await getInventory(eco.store, A);
    const after = await ownedRefs(eco.store, A);
    expect(after.ok && after.data.get("floor-lamp")).toBe(2);
  });
});

describe("look save (PATCH /api/profile)", () => {
  it("lets anyone wear a running tradition's costumes, and still refuses every other part they don't own", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      // Halloween (Oct 25 to Nov 1, Toronto; the seeded tradition, the table being unreadable here): the cat ears are free.
      vi.setSystemTime(new Date("2026-10-31T16:00:00Z"));
      const hat = wear(DEFAULT_LOOK, "accessory", "acc_cat_ears");
      expect((await saveLook(hat)).status).toBe(200);
      // A non-event part they don't own still 403s, and only it is missing (the costume is not).
      const both = await saveLook(wear(hat, "top", "top_cardigan"));
      expect(both.status).toBe(403);
      expect(await both.json()).toMatchObject({ code: "not_owned", missing: ["top_cardigan"] });
      // After Halloween the costume is a part like any other: not owned, refused.
      vi.setSystemTime(new Date("2026-11-05T16:00:00Z"));
      const after = await saveLook(hat);
      expect(after.status).toBe(403);
      expect(await after.json()).toMatchObject({ code: "not_owned", missing: ["acc_cat_ears"] });
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses a part or dye the member doesn't own, server-side", async () => {
    const cardigan = await saveLook(wear(DEFAULT_LOOK, "top", "top_cardigan"));
    expect(cardigan.status).toBe(403);
    expect(await cardigan.json()).toMatchObject({ code: "not_owned", missing: ["top_cardigan"] });
    const dyed = await saveLook({ ...DEFAULT_LOOK, hair: 10 });
    expect(await dyed.json()).toMatchObject({ code: "not_owned", missing: ["hair:10"] });
    expect(mock.adminWrites).toEqual([]);
    expect(mock.userWrites).toEqual([]);
  });
  it("saves starters and anything bought, as the server", async () => {
    expect((await saveLook(wear(wear(DEFAULT_LOOK, "top", "top_hoodie"), "bottom", "bottom_joggers"))).status).toBe(200);
    eco.fund(A, 1000);
    await buy(eco.store, A, { item_id: slug("wear-top-cardigan"), qty: 1, idempotency_key: "buy-card-1" }, noon);
    await buy(eco.store, A, { item_id: slug("dye-blossom-pink"), qty: 1, idempotency_key: "buy-dye-1" }, noon);
    expect((await saveLook({ ...wear(DEFAULT_LOOK, "top", "top_cardigan"), hair: 10 })).status).toBe(200);
    expect(mock.adminWrites).toHaveLength(2);
    expect(mock.adminWrites[1]).toMatchObject({ avatar_config: { look: { top: "top_cardigan", hair: 10 } } });
    expect(mock.userWrites.every((u) => !("avatar_config" in (u as object)))).toBe(true);
  });
});
describe("the TSI zip hoodie (David, 2026-10-27: free in the creator, TSI members only, unobtainable for anyone else)", () => {
  const hoodie = wear(DEFAULT_LOOK, "top", "top_tsi_zip_hoodie");
  it("has no price and no shop row (so no special, gift or reward), and nothing to own", () => {
    expect(seedItems().filter((i) => i.catalogue_ref === "top_tsi_zip_hoodie")).toEqual([]);
    expect(CATALOGUE.some((i) => i.catalogue_ref === "top_tsi_zip_hoodie")).toBe(false);
    expect(BATCH2_PRICES["tsi-zip-hoodie"]).toBeUndefined();
    expect(lookRefs(hoodie)).not.toContain("top_tsi_zip_hoodie");
  });
  it("saves on an active member's look with nothing owned, and refuses it for a public or inactive account, server-side", async () => {
    expect((await saveLook(hoodie)).status).toBe(200);
    for (const profile of [{ membership: "public", is_active: true }, { membership: "member", is_active: false }]) {
      mock.profile = profile;
      const res = await saveLook(hoodie);
      expect(res.status).toBe(403);
      expect(await res.json()).toMatchObject({ code: "members_only" });
    }
    expect(mock.adminWrites).toHaveLength(1);
    expect((await saveLook(DEFAULT_LOOK)).status).toBe(200);           // a non-member's look without it still saves
  });
});

describe("wardrobe batch 2 (David's modes and prices, specs/wardrobe/batch2-pricing.json)", () => {
  /** Every item David priced: its key, the shop row's catalogue_ref and category. */
  const priced = [
    ...PARTS.filter((p) => p.key && p.key in BATCH2_PRICES).map((p) => ({ key: p.key!, ref: p.id, category: p.slot === "accessory" ? "accessory" : "hair" })),
    ...Object.entries(FACE.faces).map(([key, f]) => ({ key, ref: faceRef(f.id), category: "face" })),
  ].filter((x) => BATCH2_PRICES[x.key]);   // a keyed item with no price has no row
  const rowOf = (ref: string) => seedItems().filter((i) => i.catalogue_ref === ref);

  it("sells each item exactly as priced: coins in price_coins, Gems in tc_price (price_gems); free and skipped ones unsold", () => {
    expect(priced).toHaveLength(Object.values(BATCH2_PRICES).filter((x) => x.mode !== "skip").length);
    expect(priced).toHaveLength(36 + 18);   // batch 3 priced 18 more, 2026-10-27; the blindfold (acc-14) was deleted 2026-12-04
    for (const { key, ref, category } of priced) {
      const { mode, price } = BATCH2_PRICES[key];
      const rows = rowOf(ref);
      if (mode === "free") { expect(rows, key).toHaveLength(0); continue; }
      expect(rows, key).toHaveLength(1);
      expect(rows[0], key).toMatchObject({ category, active: true, price_coins: mode === "coins" ? price : null, price_gems: mode === "gems" ? price : null, special_pool: mode === "coins" && category === "accessory",   /* a hairstyle or face is never a daily special */ sprite_url: expect.stringMatching(/^\/assets\/icons\/.+\.webp$/) });
    }
    expect(WARDROBE_B2_ITEMS).toHaveLength(priced.filter((x) => BATCH2_PRICES[x.key].mode !== "free").length);
    expect(WARDROBE_B2_ITEMS.filter((r) => r.price_gems !== null)).toHaveLength(Object.values(BATCH2_PRICES).filter((x) => x.mode === "gems").length);
    expect(OWNERSHIP_ITEMS.some((r) => /visor-blue|sci-fi/.test(r.slug))).toBe(false); // #16 skipped
    for (const r of WARDROBE_B2_ITEMS) expect(STARTER_REFS.has(r.catalogue_ref!), r.slug).toBe(false);
  });
  it("ships every row's icon: the hairstyles' creator tiles, the accessories' renders, the faces' parts on the skin", () => {
    for (const r of WARDROBE_B2_ITEMS) expect(existsSync(join(__dirname, "../../public", r.sprite_url!)), r.sprite_url!).toBe(true);
    for (const p of PARTS.filter((q) => q.key && q.slot === "accessory")) expect(existsSync(join(__dirname, "../../public/assets/icons", `${p.id}.webp`)), p.id).toBe(true);
  });
  it("keeps every earlier row where it was: the batch's positions follow them", () => {
    // The pickaxe (m6) and round 4's rods came after the batch, at their own positions (1000 on).
    const earlier = [...CATALOGUE, ...OWNERSHIP_ITEMS, ...EVENT_ITEMS].filter((r) => !WARDROBE_B2_ITEMS.includes(r) && r !== COLOUR_WHEEL_ITEM && r.position < 1000);
    const first = Math.min(...WARDROBE_B2_ITEMS.map((r) => r.position));
    expect(Math.max(...earlier.map((r) => r.position))).toBeLessThan(first);
    expect(new Set(WARDROBE_B2_ITEMS.map((r) => r.position)).size).toBe(WARDROBE_B2_ITEMS.length);
  });
});

describe("look save with wardrobe batch 2 (PATCH /api/profile: priced items are owned, free ones anyone's)", () => {
  const cowboy = () => wear(wear(DEFAULT_LOOK, "back", "hair_curly_pigtails"), "accessory", "acc_cowboy_hat");
  const vampire = { eyes: "caret_hash", mouth: "fangs", extras: ["stitches"] };

  it("refuses a priced hairstyle, accessory or whole face's part the member doesn't own, naming each", async () => {
    const res = await saveLook(cowboy());
    expect(res.status).toBe(403);
    expect((await res.json()).missing.sort()).toEqual(["acc_cowboy_hat", "hair_curly_pigtails"]);
    // a whole face's eyes alone, or its accent mixed with free parts, needs that face
    const eyes = await saveLook({ ...DEFAULT_LOOK, eyes: "caret_hash" });
    expect(await eyes.json()).toMatchObject({ code: "not_owned", missing: ["face:vampire"] });
    const accent = await saveLook({ ...DEFAULT_LOOK, extras: ["stitches", "blush"] });
    expect(await accent.json()).toMatchObject({ code: "not_owned", missing: ["face:vampire"] });
    // round 2: #22's ushanka and goggles are their own row
    const hat = await saveLook(wear(DEFAULT_LOOK, "accessory", "acc_ushanka_goggles"));
    expect(await hat.json()).toMatchObject({ code: "not_owned", missing: ["acc_ushanka_goggles"] });
    expect(mock.adminWrites).toEqual([]);
  });
  it("saves the free ones with nothing owned: glasses #06, faces #21 and #22", async () => {
    const free = wear({ ...DEFAULT_LOOK, eyes: "squint", mouth: "tongue_out", extras: ["nose_shade"] }, "accessory", "acc_thin_glasses");
    expect((await saveLook(free)).status).toBe(200);
    expect((await saveLook(wear(DEFAULT_LOOK, "accessory", "acc_thin_glasses"))).status).toBe(200);
    expect(mock.adminWrites.at(-1)).toMatchObject({ avatar_config: { look: { acc: { face: "acc_thin_glasses" } } } });
  });
  it("saves them once bought, in coins or in Gems; one whole face unlocks all its parts", async () => {
    eco.fund(A, 1000, 400);
    for (const s of ["wear-hair-curly-pigtails", "wear-acc-cowboy-hat", "face-vampire"]) {
      expect(await buy(eco.store, A, { item_id: slug(s), qty: 1, idempotency_key: `buy-${s}` }, noon), s).toMatchObject({ ok: true });
    }
    // Gems at David's price; coins at it, or a coin row's daily-special discount
    expect(eco.gemsOf(A)).toBe(400 - 200);
    expect(eco.coinsOf(A)).toBeGreaterThanOrEqual(1000 - 150 - 250);
    expect(eco.coinsOf(A)).toBeLessThan(1000 - (150 + 250) / 2);
    expect((await saveLook(cowboy())).status).toBe(200);
    expect((await saveLook({ ...cowboy(), ...vampire })).status).toBe(200);
    expect(mock.adminWrites.at(-1)).toMatchObject({ avatar_config: { look: { back: "hair_curly_pigtails", eyes: "caret_hash", mouth: "fangs", extras: ["stitches"], acc: { head: "acc_cowboy_hat" } } } });
    // round 2: the ushanka and goggles are sold alone, never granted
    expect(await (await saveLook(wear(cowboy(), "accessory", "acc_ushanka_goggles"))).json()).toMatchObject({ code: "not_owned", missing: ["acc_ushanka_goggles"] });
    // another face's part still needs its own face
    expect(await (await saveLook({ ...DEFAULT_LOOK, ...vampire, eyes: "cat_wide" })).json()).toMatchObject({ code: "not_owned", missing: ["face:silly_cat"] });
  });
});

describe("the hair colour wheel (head-v10; David, 2026-10-17: a one-time 250-Gem shop item, no longer any dye)", () => {
  it("is its own 250-Gem shop row, sold once, never a special", () => {
    const rows = seedItems().filter((i) => i.catalogue_ref === CUSTOM_HAIR_REF);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ slug: "hair-colour-wheel", category: "hair", price_coins: null, price_gems: 250, active: true, special_pool: false, stackable: false, sprite_url: "/assets/icons/colour-wheel.webp" });
    expect(existsSync(join(__dirname, "../../public/assets/icons/colour-wheel.webp"))).toBe(true);
    expect(STARTER_REFS.has(CUSTOM_HAIR_REF)).toBe(false);
  });
  it("is unlocked by owning the wheel, never by a dye or the free presets", () => {
    expect(customHairUnlocked(new Set(STARTER_PARTS))).toBe(false);
    expect(customHairUnlocked(new Set(FREE_HAIR.map(dyeRef)))).toBe(false);
    for (const h of DYE_HAIR) expect(customHairUnlocked(new Set([dyeRef(h)])), `dye ${h}`).toBe(false);
    expect(customHairUnlocked(new Set([CUSTOM_HAIR_REF]))).toBe(true);
  });
  it("refuses a custom colour in a saved look without a dye, server-side", async () => {
    const res = await saveLook({ ...DEFAULT_LOOK, hairColor: "#33CC99" });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ code: "not_owned", missing: [CUSTOM_HAIR_REF] });
    expect(mock.adminWrites).toEqual([]);
  });
  it("still refuses it with a dye, and saves it once the member has bought the wheel; the dyes stay preset colours", async () => {
    eco.fund(A, 1000, 300);
    await buy(eco.store, A, { item_id: slug("dye-blossom-pink"), qty: 1, idempotency_key: "buy-dye-wheel" }, noon);
    const dyed = await saveLook({ ...DEFAULT_LOOK, hairColor: "#33cc99" });
    expect(dyed.status).toBe(403);
    expect(await dyed.json()).toMatchObject({ code: "not_owned", missing: [CUSTOM_HAIR_REF] });
    expect((await saveLook({ ...DEFAULT_LOOK, hair: 10 })).status).toBe(200);   // the dye is a preset colour
    expect(await buy(eco.store, A, { item_id: slug("hair-colour-wheel"), qty: 1, idempotency_key: "buy-wheel-1" }, noon)).toMatchObject({ ok: true });
    expect(eco.gemsOf(A)).toBe(300 - 250);
    expect((await saveLook({ ...DEFAULT_LOOK, hairColor: "#33cc99" })).status).toBe(200);
    expect(mock.adminWrites.at(-1)).toMatchObject({ avatar_config: { look: { hairColor: "#33CC99" } } });
    // a one-time unlock: a second purchase is refused
    expect(await buy(eco.store, A, { item_id: slug("hair-colour-wheel"), qty: 1, idempotency_key: "buy-wheel-2" }, noon)).toMatchObject({ ok: false });
  });
});

describe("craft-only parts (David's wardrobe cut, playtest round 1)", () => {
  const CRAFT_ONLY = ["acc_shell_necklace", "outfit_koi_kimono", "outfit_monarch_cape", "outfit_silk_sweater"];

  it("are no starters and no shop rows: each is its crafted item, with a recipe", () => {
    for (const id of CRAFT_ONLY) {
      expect(STARTER_PARTS.includes(id), id).toBe(false);
      expect(OWNERSHIP_ITEMS.some((c) => c.catalogue_ref === id), id).toBe(false);
      const item = CRAFTED_ITEMS.find((c) => c.catalogue_ref === id);
      expect(item, id).toBeDefined();
      expect(RECIPES.some((r) => r.output.key === item!.slug), id).toBe(true);
    }
  });
  it("are crafted, owned and worn: the profile refuses one before it is made and saves it after", async () => {
    const m = memoryCraftingStore(eco, () => noon);
    const look = wear(wear(DEFAULT_LOOK, "accessory", "acc_shell_necklace"), "onepiece", "outfit_koi_kimono");
    const before = await saveLook(look);
    expect(before.status).toBe(403);
    expect((await before.json()).missing.sort()).toEqual(["acc_shell_necklace", "outfit_koi_kimono"]);
    for (const id of ["acc-shell-necklace", "outfit-koi-kimono"]) {
      const recipe = RECIPES.find((r) => r.id === id)!;
      for (const [k, n] of Object.entries(recipe.ingredients)) eco.give(A, k, n);
      await learnFromQuest(m.store, A, id);
      expect(await craft(m.store, A, { recipe_id: id, idempotency_key: `craft-${id}` }), id).toMatchObject({ ok: true });
    }
    const owned = await ownedRefs(eco.store, A);
    expect(owned.ok && ["acc_shell_necklace", "outfit_koi_kimono"].every((ref) => owned.data.has(ref))).toBe(true);
    expect((await saveLook(look)).status).toBe(200);
    expect(mock.adminWrites.at(-1)).toMatchObject({ avatar_config: { look: { onepiece: "outfit_koi_kimono", acc: { neck: "acc_shell_necklace" } } } });
  });
  it("a saved look with removed parts saves as its parsed defaults (nothing to own)", async () => {
    const res = await saveLook({ ...DEFAULT_LOOK, eyes: "E1.4", mouth: "M2.1", onepiece: "onepiece_raincape", top: null, bottom: null, acc: { head: "acc_beanie", neck: "acc_scarf" } });
    expect(res.status).toBe(200);
    expect(mock.adminWrites.at(-1)).toMatchObject({ avatar_config: { look: { eyes: DEFAULT_LOOK.eyes, mouth: DEFAULT_LOOK.mouth, onepiece: null, top: DEFAULT_LOOK.top, bottom: DEFAULT_LOOK.bottom, acc: {} } } });
  });
});

describe("home save (PUT /api/homes/layout)", () => {
  it("refuses a piece, an extra copy or a finish the member doesn't own, server-side", async () => {
    expect((await saveLayout(defaultLayout())).status).toBe(200); // the starter room is granted
    const sofa = await saveLayout(withPiece(defaultLayout(), "lounge-sofa", [2, 1]), 1);
    expect(sofa.status).toBe(422);
    expect(await sofa.json()).toMatchObject({ code: "not_owned" });
    expect((await saveLayout(withPiece(defaultLayout(), "floor-lamp", [5, 2]), 1)).status).toBe(422); // one lamp owned, two placed
    expect((await saveLayout({ ...defaultLayout(), rooms: [{ ...defaultLayout().rooms[0], wallpaper: "brick00" }] }, 1)).status).toBe(422);
    expect((await homes.store.getHome(A)).revision).toBe(1);
  });
  it("accepts them once bought", async () => {
    eco.fund(A, 2000);
    await buy(eco.store, A, { item_id: slug("furn-lounge-sofa"), qty: 1, idempotency_key: "buy-sofa-1" }, noon);
    await buy(eco.store, A, { item_id: slug("wall-brick"), qty: 1, idempotency_key: "buy-brick-1" }, noon);
    const doc = withPiece(defaultLayout(), "lounge-sofa", [2, 1]);
    expect((await saveLayout({ ...doc, rooms: [{ ...doc.rooms[0], wallpaper: "brick00" }] })).status).toBe(200);
  });
});
