/** The ambient remix's environment map as a PPM: each 2 m pixel tinted by its environments' weights (specs/audio/ambient-remix.md section 1). Usage: vite-node -c vitest.config.ts scripts/ambientMap.ts <out.ppm> */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import worldDoc from "@/data/world/world.json";
import { DEMO_SPOTS, OUTDOOR_ENVS, buildEnvField } from "@/lib/game/ambientRemix";
import { loadWorldFromDisk } from "@/lib/game/world/disk";
import { villageOfWorld } from "@/lib/game/world/village";
import { isLand } from "@/lib/game/world/terrain";

const COLORS: Record<string, [number, number, number]> = {
  beach: [236, 208, 140], sea: [70, 120, 170], wharf: [150, 100, 60], plaza: [210, 110, 90],
  meadow: [150, 190, 90], forest: [50, 110, 60], mountain: [150, 140, 130], ruins: [130, 90, 150],
};
const terrain = villageOfWorld(loadWorldFromDisk(join(process.cwd(), "data/world"))).terrain!;
const field = buildEnvField(worldDoc, (x, z) => !isLand(terrain, x, z));
const S = 2, x0 = worldDoc.originX, z0 = worldDoc.originZ, w = worldDoc.width / S, h = worldDoc.depth / S;
const px = Buffer.alloc(w * h * 3);
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
  const x = x0 + i * S, z = z0 + j * S, wt = field.weightsAt(x, z), c = [0, 0, 0];
  for (const e of OUTDOOR_ENVS) for (let k = 0; k < 3; k++) c[k] += wt[e] * COLORS[e][k];
  const shade = isLand(terrain, x, z) ? 1 : 0.85;
  for (let k = 0; k < 3; k++) px[(j * w + i) * 3 + k] = Math.round(c[k] * shade);
}
for (const [env, p] of Object.entries(DEMO_SPOTS)) {
  const ci = Math.round((p.x - x0) / S), cj = Math.round((p.z - z0) / S);
  for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const o = ((cj + dj) * w + ci + di) * 3; if (o >= 0 && o < px.length) px.fill(255, o, o + 3); }
  console.log(env, ci * S / S, cj);
}
writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), px]));
