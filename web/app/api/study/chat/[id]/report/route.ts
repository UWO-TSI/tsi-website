import { NextResponse } from "next/server";
import { z } from "zod";
import { reportChat } from "@/lib/study/chat";
import { supabaseStudyStore } from "@/lib/study/supabaseStore";
import { isReported, notifyStoredReport } from "@/lib/server/discordReports";
import { jsonResult, withStore } from "@/lib/server/memberContext";

// POST /api/study/chat/:id/report { reason? }: flag for T1/T2; hidden for the reporter.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await withStore(supabaseStudyStore);
  if (ctx instanceof NextResponse) return ctx;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ ok: false, error: "Invalid message" }, { status: 400 });
  const body = (await request.json().catch(() => ({}))) as { reason?: unknown };
  const reason = typeof body.reason === "string" ? body.reason : "";
  const repeat = await isReported(ctx.db, "table_chat", id);
  const r = await reportChat(ctx.store, ctx.userId, id, reason, ctx.now);
  if (r.ok && !repeat) await notifyStoredReport(ctx.db, "table_chat", id, ctx.userId, reason.slice(0, 200));
  return jsonResult(r, "messages");
}
