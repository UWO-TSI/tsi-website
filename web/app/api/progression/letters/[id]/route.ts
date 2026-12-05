import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseProgressionStore } from "@/lib/progression/supabaseStore";
import { isReported, notifyStoredReport } from "@/lib/server/discordReports";
import { badRequest, jsonResult, withStore } from "@/lib/server/memberContext";
import { storeFailure } from "@/lib/progression/service";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("read") }),
  z.object({ action: z.literal("report"), reason: z.string().trim().max(200).optional() }),
]);

// PATCH /api/progression/letters/:id: mark read, or report a note (recipient only).
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await withStore(supabaseProgressionStore);
  if (ctx instanceof NextResponse) return ctx;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return badRequest();
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return badRequest();
  try {
    const at = ctx.now.toISOString();
    const repeat = parsed.data.action === "report" && (await isReported(ctx.db, "note", id));
    const ok =
      parsed.data.action === "read"
        ? await ctx.store.markLetterRead(ctx.userId, id, at)
        : await ctx.store.reportLetter(ctx.userId, id, parsed.data.reason ?? "", at);
    if (!ok) return NextResponse.json({ ok: false, error: "Letter not found." }, { status: 404 });
    if (parsed.data.action === "report" && !repeat) await notifyStoredReport(ctx.db, "note", id, ctx.userId, parsed.data.reason ?? "");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonResult(storeFailure(err), "");
  }
}
