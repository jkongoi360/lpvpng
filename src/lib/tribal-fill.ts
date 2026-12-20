// Random Fill by tribal grouping (shared by server and client).
//
// In each ward, the candidates whose home group the ward belongs to take
// between 60% and 75% of the valid votes (always over 60%), shared between
// them. The rest goes to the other candidates, weighted towards those whose
// home group is near this ward's group. 2nd and 3rd preferences lean the same
// way: towards candidates from groups near the voter's own candidate.
//
// Popularity (0-100% per candidate per ward) scales each candidate's share of
// the remainder and of 2nd/3rd preferences: 0% gets none of it, 100% the
// most. The home group's own 60%+ share is not affected.

export type TribalGroup = { id: string; name: string; color: string; wardIds: string[] };
export type TribalData = {
  groups: TribalGroup[];
  // groupId -> groupId -> km between group centres (missing = unknown)
  distanceKm: Record<string, Record<string, number>>;
};

export const HOME_SHARE_MIN = 0.6;
export const HOME_SHARE_MAX = 0.75;

// Split `total` into integers proportional to `weights` that sum exactly to
// `total` (largest remainder).
export function weightedSplit(total: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const sum = weights.reduce((a, b) => a + b, 0);
  const w = sum > 0 ? weights : weights.map(() => 1);
  const s = sum > 0 ? sum : w.length;
  const exact = w.map((x) => (x / s) * total);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = exact
    .map((x, i) => [x - Math.floor(x), i] as const)
    .sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0; k++, left--) out[order[k % order.length][1]]++;
  return out;
}

export const DEFAULT_POPULARITY = 50;

export type PopularityOf = (wardId: string, candidateId: number) => number;

export function makeTribalFill(
  tribal: TribalData,
  homeGroup: Record<number, string>,
  candidateIds: number[],
  popularity: PopularityOf = () => DEFAULT_POPULARITY
) {
  const pop = (wardId: string, id: number) =>
    Math.max(0, Math.min(100, popularity(wardId, id))) / 100;
  const groupOfWard = new Map<string, string>();
  for (const g of tribal.groups) for (const id of g.wardIds) groupOfWard.set(id, g.id);

  // Typical distance between groups: the scale for "near" vs "far", and the
  // stand-in when a distance is unknown or a candidate has no home group.
  const all = Object.values(tribal.distanceKm)
    .flatMap((r) => Object.values(r))
    .filter((d) => d > 0)
    .sort((a, b) => a - b);
  const typical = all.length ? all[Math.floor(all.length / 2)] : 10;

  const dist = (a: string | undefined, b: string | undefined) =>
    !a || !b ? typical : a === b ? 0 : (tribal.distanceKm[a]?.[b] ?? typical);
  // Closer groups get bigger weights; the jitter keeps it random.
  const nearness = (d: number) => Math.exp(-d / typical) * (0.6 + Math.random() * 0.8);

  function first(wardId: string, valid: number): Record<number, number> {
    const g = groupOfWard.get(wardId);
    const home = g ? candidateIds.filter((id) => homeGroup[id] === g) : [];
    const others = candidateIds.filter((id) => !home.includes(id));
    const out: Record<number, number> = Object.fromEntries(candidateIds.map((id) => [id, 0]));
    const put = (ids: number[], votes: number[]) => ids.forEach((id, i) => (out[id] += votes[i]));

    if (home.length && others.length) {
      const share = HOME_SHARE_MIN + Math.random() * (HOME_SHARE_MAX - HOME_SHARE_MIN);
      const overSixty = Math.min(valid, Math.floor(valid * HOME_SHARE_MIN) + 1);
      const homeTotal = Math.min(valid, Math.max(overSixty, Math.round(valid * share)));
      put(home, weightedSplit(homeTotal, home.map(() => 0.5 + Math.random())));
      put(others, weightedSplit(valid - homeTotal, others.map((id) => nearness(dist(g, homeGroup[id])) * pop(wardId, id))));
    } else {
      const ids = home.length ? home : candidateIds;
      put(ids, weightedSplit(valid, ids.map((id) => nearness(dist(g, homeGroup[id])) * pop(wardId, id))));
    }
    return out;
  }

  // Each candidate's voters give their 2nd and 3rd preferences mostly to
  // candidates from groups near their own candidate's group.
  function prefs(wardId: string, firstVotes: Record<number, number>) {
    const g = groupOfWard.get(wardId);
    const second: Record<number, number> = Object.fromEntries(candidateIds.map((id) => [id, 0]));
    const third: Record<number, number> = Object.fromEntries(candidateIds.map((id) => [id, 0]));
    for (const c of candidateIds) {
      const others = candidateIds.filter((o) => o !== c);
      if (!others.length) continue;
      const from = homeGroup[c] || g;
      const w2 = others.map((o) => nearness(dist(from, homeGroup[o])) * pop(wardId, o));
      const w3 = others.map((o) => nearness(dist(from, homeGroup[o])) * pop(wardId, o));
      weightedSplit(firstVotes[c] ?? 0, w2).forEach((v, i) => (second[others[i]] += v));
      weightedSplit(firstVotes[c] ?? 0, w3).forEach((v, i) => (third[others[i]] += v));
    }
    return { second, third };
  }

  return { first, prefs, groupOfWard };
}
