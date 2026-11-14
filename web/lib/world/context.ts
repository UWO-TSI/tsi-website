import { NextResponse } from "next/server";
import { withStore, type MemberContext } from "@/lib/server/memberContext";
import { devActor, devWorld } from "./devWorld";
import { supabaseWorldStore } from "./supabaseStore";
import type { WorldStore } from "./store";

/** Who's asking and the world records to use: Supabase, or the local bench's memory for a dev token (lib/world/devWorld). */
export async function worldContext(request: Request): Promise<{ userId: string; now: Date; store: WorldStore } | (MemberContext & { store: WorldStore }) | NextResponse> {
  const dev = devActor(request);
  if (dev) return { userId: dev.userId, now: new Date(), store: devWorld(dev) };
  return withStore(supabaseWorldStore);
}
