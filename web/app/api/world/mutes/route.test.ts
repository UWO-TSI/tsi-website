/** /api/world/mutes: your mutes, and the realtime server told at once. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { memoryWorldStore } from "@/lib/world/memoryStore";

const mock = vi.hoisted(() => ({ ctx: null as unknown, notices: [] as unknown[][], answer: "applied" as string }));
vi.mock("@/lib/server/memberContext", async (original) => ({
  ...(await original<typeof import("@/lib/server/memberContext")>()),
  withStore: async () => mock.ctx,
}));
vi.mock("@/lib/server/realtimeNotify", () => ({
  notifyRealtime: async (...args: unknown[]) => (mock.notices.push(args), mock.answer),
}));

import { DELETE, GET, POST } from "./route";

const A = "00000000-0000-4000-8000-0000000000aa";
const B = "00000000-0000-4000-8000-0000000000bb";
let m: ReturnType<typeof memoryWorldStore>;
const as = (userId: string) => (mock.ctx = { userId, tier: 5, now: new Date(), db: null, store: m.store });
const json = async (res: Response) => ({ status: res.status, body: await res.json() });
const get = () => GET(new Request("http://localhost/api/world/mutes")).then(json);
const post = (body: unknown) => POST(new Request("http://localhost/api/world/mutes", { method: "POST", body: JSON.stringify(body) })).then(json);
const del = (q: string) => DELETE(new Request(`http://localhost/api/world/mutes${q}`, { method: "DELETE" })).then(json);

beforeEach(() => {
  m = memoryWorldStore();
  m.member(A, "Maple");
  m.member(B, "Birch");
  mock.notices = [];
  mock.answer = "applied";
  as(A);
});

describe("/api/world/mutes", () => {
  it("passes signed-out through", async () => {
    const out = () => (mock.ctx = NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 }));
    out();
    expect((await get()).status).toBe(401);
    out();
    expect((await post({ member_id: B })).status).toBe(401);
    out();
    expect((await del(`?member_id=${B}`)).status).toBe(401);
    expect(mock.notices).toEqual([]);
  });

  it("mutes, tells the realtime server, and lists with world names (never real names); a mute is not a block", async () => {
    expect(await post({ member_id: B.toUpperCase() })).toEqual({ status: 200, body: { ok: true, mutes: [{ member_id: B, world_name: "Birch", created_at: expect.any(String) }], realtime: "applied" } });
    expect(mock.notices).toEqual([["/internal/mute", { muter_id: A, muted_id: B, muted: true }]]);
    expect(m.blocks).toEqual([]);
    expect((await get()).body.mutes).toHaveLength(1);
  });

  it("unmutes by query and tells the realtime server; not muted is fine", async () => {
    await post({ member_id: B });
    expect(await del(`?member_id=${B}`)).toEqual({ status: 200, body: { ok: true, mutes: [], realtime: "applied" } });
    expect(mock.notices.at(-1)).toEqual(["/internal/mute", { muter_id: A, muted_id: B, muted: false }]);
    expect((await del(`?member_id=${B}`)).status).toBe(200);
  });

  it("refuses yourself, strangers, a bad id and extra fields", async () => {
    expect((await post({ member_id: A })).status).toBe(400);
    expect((await post({ member_id: "00000000-0000-4000-8000-0000000000ee" })).status).toBe(404);
    expect((await post({ member_id: "nope" })).status).toBe(400);
    expect((await post({ member_id: B, extra: 1 })).status).toBe(400);
    expect((await del("?member_id=nope")).status).toBe(400);
    expect(mock.notices).toEqual([]);
  });

  it("a failed notify still saves the mute and says so", async () => {
    mock.answer = "failed";
    expect((await post({ member_id: B })).body).toMatchObject({ ok: true, realtime: "failed", mutes: [{ member_id: B }] });
  });
});
