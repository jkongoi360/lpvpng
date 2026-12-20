import { promises as fs } from "node:fs";
import path from "node:path";
import type { TribalData, TribalGroup } from "@/lib/tribal-fill";

// Tribal (population) groupings come from the SmartVoter app on the same
// droplet, so a group edited there shows up here on the next page load.
// Group centres are the average of their wards' map positions, which gives
// the distances used to favour nearby groups in Random Fill.
const DATA_DIR = process.env.SMARTVOTER_DATA_DIR || "/var/www/smartvoter/data";

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(path.join(DATA_DIR, file), "utf8")) as T;
  } catch {
    return null;
  }
}

function km(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLng = (b[1] - a[1]) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export async function loadTribalGroups(
  slug: string,
  wardIds: string[]
): Promise<TribalData | null> {
  const all = await readJson<Record<string, TribalGroup[]>>("wardGroups.json");
  const known = new Set(wardIds);
  const groups = (all?.[slug] ?? [])
    .map((g) => ({
      id: String(g.id),
      name: String(g.name),
      color: String(g.color ?? "#71717a"),
      wardIds: (g.wardIds ?? []).filter((id) => known.has(id)),
    }))
    .filter((g) => g.wardIds.length > 0);
  if (groups.length === 0) return null;

  const pos = (await readJson<Record<string, [number, number]>>("wardOverrides.json")) ?? {};
  const centre = new Map<string, [number, number]>();
  for (const g of groups) {
    const pts = g.wardIds.map((id) => pos[id]).filter((p): p is [number, number] => Array.isArray(p));
    if (pts.length) {
      centre.set(g.id, [
        pts.reduce((s, p) => s + p[0], 0) / pts.length,
        pts.reduce((s, p) => s + p[1], 0) / pts.length,
      ]);
    }
  }

  const distanceKm: Record<string, Record<string, number>> = {};
  for (const a of groups) {
    distanceKm[a.id] = {};
    for (const b of groups) {
      const ca = centre.get(a.id);
      const cb = centre.get(b.id);
      if (a.id === b.id) distanceKm[a.id][b.id] = 0;
      else if (ca && cb) distanceKm[a.id][b.id] = Math.round(km(ca, cb) * 10) / 10;
    }
  }
  return { groups, distanceKm };
}
