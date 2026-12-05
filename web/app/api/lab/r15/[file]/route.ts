import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";

// The R15 bodies for the in-world harness (lane body-r15, components/lab/R15Preview.tsx): dev-only, like all /lab.
// Serves art/characters/r15/out/r15_*.glb by name; nothing else.
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (process.env.NODE_ENV === "production" || !/^r15_[a-z0-9_]+\.glb$/.test(file)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const body = fs.readFileSync(path.join(process.cwd(), "..", "art", "characters", "r15", "out", file));
    return new NextResponse(body, { headers: { "content-type": "model/gltf-binary", "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
