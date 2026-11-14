import { beforeEach, describe, expect, it } from "vitest";
import { notifyDiscordReport, reportPayload, resetDiscordWarning, type ReportNotice } from "./discordReports";

const A = "00000000-0000-4000-8000-0000000000aa";
const B = "00000000-0000-4000-8000-0000000000bb";
const URL = "https://discord.example/api/webhooks/123/fake-token";
const notice: ReportNotice = {
  kind: "world_line",
  reporter: { id: A, name: "Maple" },
  target: { id: B, name: "Birch" },
  reason: "Rude or mean",
  text: "you are a **** @everyone",
  where: "cafe",
  context: [{ name: "Maple", text: "hi" }, { name: "Birch", text: "you are a **** @everyone" }],
  at: new Date("2026-12-20T17:00:00Z"),
};
const ok = () => new Response(null, { status: 204 });
beforeEach(() => resetDiscordWarning());

describe("the Discord report post", () => {
  it("builds one embed with world names and ids, the line, its context, the time and a link to the queue; no mentions", () => {
    const p = reportPayload(notice, "https://play.tethos.ca/student/dashboard/admin/moderation");
    expect(p.allowed_mentions).toEqual({ parse: [] });
    const e = p.embeds[0];
    expect(e).toMatchObject({ title: "Report: a chat line", url: "https://play.tethos.ca/student/dashboard/admin/moderation", timestamp: "2026-12-20T17:00:00.000Z" });
    expect(e.fields.map((f) => f.name)).toEqual(["Reported", "Reported by", "Reason", "What was said (cafe)", "The room just before"]);
    expect(e.fields[0].value).toBe(`Birch (\`${B}\`)`);
    expect(e.fields[1].value).toBe(`Maple (\`${A}\`)`);
    expect(JSON.stringify(p)).not.toMatch(/@everyone/); // a zero-width space breaks the mention, whatever allowed_mentions does
  });

  it("stays inside Discord's limits and can't leave its code block", () => {
    const p = reportPayload({ ...notice, text: "x".repeat(5000) + "``` @here", context: Array.from({ length: 40 }, () => ({ name: "Birch", text: "y".repeat(300) })) });
    for (const f of p.embeds[0].fields) expect(f.value.length).toBeLessThanOrEqual(1024);
    expect(JSON.stringify(p).length).toBeLessThan(6000);
    expect(reportPayload({ ...notice, text: "a ``` b" }).embeds[0].fields[3].value.match(/```/g)).toHaveLength(2);
  });

  it("falls back to Islander for a player with no world name", () => {
    expect(reportPayload({ ...notice, target: { id: B, name: null } }).embeds[0].fields[0].value).toMatch(/^Islander /);
  });

  it("posts JSON to the env URL and says sent", async () => {
    let seen: { url: string; body: unknown } | null = null;
    const r = await notifyDiscordReport(notice, { env: { DISCORD_REPORTS_WEBHOOK_URL: URL }, fetch: async (u, init) => ((seen = { url: String(u), body: JSON.parse(String(init?.body)) }), ok()) });
    expect(r).toBe("sent");
    expect(seen).toMatchObject({ url: URL, body: { username: "Tethos reports" } });
  });

  it("skips quietly when the URL isn't set, and logs once", async () => {
    const logs: string[] = [];
    let called = false;
    const o = { env: {}, fetch: async () => ((called = true), ok()), log: (m: string) => void logs.push(m) };
    expect(await notifyDiscordReport(notice, o)).toBe("skipped");
    expect(await notifyDiscordReport(notice, o)).toBe("skipped");
    expect(called).toBe(false);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatch(/DISCORD_REPORTS_WEBHOOK_URL is not set/);
  });

  it("a failing Discord (error status, network error, timeout) says failed, never throws, never logs the URL", async () => {
    const logs: string[] = [];
    const base = { env: { DISCORD_REPORTS_WEBHOOK_URL: URL }, log: (m: string) => void logs.push(m) };
    expect(await notifyDiscordReport(notice, { ...base, fetch: async () => new Response("no", { status: 500 }) })).toBe("failed");
    expect(await notifyDiscordReport(notice, { ...base, fetch: async () => { throw new TypeError(`fetch failed ${URL}`); } })).toBe("failed");
    expect(await notifyDiscordReport(notice, { ...base, timeoutMs: 20, fetch: (_u, init) => new Promise((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal!.reason))) })).toBe("failed");
    expect(logs).toHaveLength(3);
    for (const l of logs) expect(l).not.toContain("fake-token");
  });
});
