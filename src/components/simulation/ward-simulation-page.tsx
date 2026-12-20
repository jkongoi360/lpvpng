"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { generateBallots, runLPVCount, CANDIDATE_COLORS } from "@/lib/lpv-algorithm";
import { randomSplitTotal, randomPercentSplit } from "@/lib/random-fill";
import { DEFAULT_POPULARITY, HOME_SHARE_MAX, HOME_SHARE_MIN, makeTribalFill, weightedSplit, type TribalData } from "@/lib/tribal-fill";
import type {
  Electorate,
  ElectorateLLGData,
  CandidateVoteInput,
  SimulationResult,
  Candidate,
} from "@/types";

interface Props {
  electorate: Electorate;
  llgData: ElectorateLLGData;
  candidateCount: number;
  tribalGroups: TribalData | null;
  initialRunId: number | null;
}

type RunSummary = {
  id: number;
  candidateCount: number;
  winnerName: string;
  winnerVotes: number;
  winnerPct: number;
  rounds: number;
  createdAt: string;
};

// Per-ward: 1st, 2nd, 3rd preference vote counts per candidate
interface WardVotes {
  wardId: string;
  first: Record<number, number>;   // candidateId -> 1st pref votes
  second: Record<number, number>;  // candidateId -> 2nd pref votes
  third: Record<number, number>;   // candidateId -> 3rd pref votes
  invalid: Record<number, number>; // candidateId -> invalid votes
}

export function WardSimulationPage({ electorate, llgData, candidateCount, tribalGroups, initialRunId }: Props) {
  const router = useRouter();
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [visibleRounds, setVisibleRounds] = useState(0);
  const [openRounds, setOpenRounds] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  const candidateNames = useMemo(
    () =>
      Array.from({ length: candidateCount }, (_, i) => ({
        id: i + 1,
        name: `Candidate ${String.fromCharCode(65 + (i % 26))}${i >= 26 ? Math.floor(i / 26) : ""}`,
      })),
    [candidateCount]
  );

  const [names, setNames] = useState(candidateNames);
  // candidateId -> home tribal group id ("" = not set)
  const [homeGroup, setHomeGroup] = useState<Record<number, string>>({});
  // Popularity 0-100%: a default per candidate, overridden per ward.
  const [defaultPop, setDefaultPop] = useState<Record<number, number>>({});
  const [wardPop, setWardPop] = useState<Record<string, Record<number, number>>>({});
  const popOf = useCallback(
    (wardId: string, id: number) => wardPop[wardId]?.[id] ?? defaultPop[id] ?? DEFAULT_POPULARITY,
    [wardPop, defaultPop]
  );
  const clampPct = (v: string) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
  const tribalActive =
    !!tribalGroups && candidateNames.some((c) => !!homeGroup[c.id]);

  // ── Saving ────────────────────────────────────────────────────────────
  // Candidate names and home groups are saved per electorate as they change;
  // every completed count is saved as a session that can be reopened.
  const [setupStatus, setSetupStatus] = useState<"" | "saving" | "saved" | "error">("");
  const [runStatus, setRunStatus] = useState<string>("");
  const [savedRuns, setSavedRuns] = useState<RunSummary[] | null>(null);
  const [openedRun, setOpenedRun] = useState<RunSummary | null>(null);
  const setupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef({ names, homeGroup, defaultPop, wardPop });
  latest.current = { names, homeGroup, defaultPop, wardPop };

  const persistSetup = useCallback(
    () => {
      if (setupTimer.current) clearTimeout(setupTimer.current);
      setSetupStatus("saving");
      setupTimer.current = setTimeout(async () => {
        const { names: nextNames, homeGroup: nextGroups, defaultPop: dPop, wardPop: wPop } = latest.current;
        // Keep entries beyond this candidate count (e.g. saved with 8, opened with 5).
        let existing: { name: string; homeGroup: string; popularity?: number }[] = [];
        let existingWard: Record<string, (number | null)[]> = {};
        try {
          const r = await fetch(`/api/sim/setup?electorate=${encodeURIComponent(electorate.slug)}`, { cache: "no-store" });
          if (r.ok) {
            const j = await r.json();
            existing = j.candidates ?? [];
            existingWard = j.wardPopularity ?? {};
          }
        } catch {}
        const merged = Array.from({ length: Math.max(existing.length, nextNames.length) }, (_, i) =>
          i < nextNames.length
            ? {
                name: nextNames[i].name,
                homeGroup: nextGroups[nextNames[i].id] ?? "",
                popularity: dPop[nextNames[i].id] ?? DEFAULT_POPULARITY,
              }
            : existing[i]
        );
        const wardPopularity: Record<string, (number | null)[]> = {};
        for (const w of allWards) {
          const old = existingWard[w.id] ?? [];
          const arr = Array.from({ length: Math.max(old.length, nextNames.length) }, (_, i) =>
            i < nextNames.length ? (wPop[w.id]?.[nextNames[i].id] ?? null) : (old[i] ?? null)
          );
          if (arr.some((v) => v !== null)) wardPopularity[w.id] = arr;
        }
        try {
          const r = await fetch("/api/sim/setup", {
            method: "PUT",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ electorate: electorate.slug, candidates: merged, wardPopularity }),
          });
          setSetupStatus(r.ok ? "saved" : "error");
        } catch {
          setSetupStatus("error");
        }
      }, 700);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [electorate.slug]
  );

  const loadRuns = useCallback(async () => {
    try {
      const r = await fetch(`/api/sim/runs?electorate=${encodeURIComponent(electorate.slug)}`, { cache: "no-store" });
      if (r.ok) setSavedRuns((await r.json()).runs);
    } catch {}
  }, [electorate.slug]);

  const allWards = useMemo(
    () => llgData.llgs.flatMap((llg) => llg.wards.map((w) => ({ ...w, llgName: llg.name }))),
    [llgData]
  );

  const emptyVotes = useCallback(
    () => Object.fromEntries(candidateNames.map((c) => [c.id, 0])),
    [candidateNames]
  );

  const [wardVotes, setWardVotes] = useState<WardVotes[]>(() =>
    allWards.map((w) => ({
      wardId: w.id,
      first: emptyVotes(),
      second: emptyVotes(),
      third: emptyVotes(),
      invalid: emptyVotes(),
    }))
  );

  const openRun = useCallback(
    async (id: number, count: number) => {
      if (count !== candidateCount) {
        router.push(`/electorate/${electorate.slug}/simulate-wards?candidates=${count}&run=${id}`);
        return;
      }
      setRunStatus("Opening saved session…");
      try {
        const r = await fetch(`/api/sim/runs/${id}`, { cache: "no-store" });
        if (!r.ok) throw new Error();
        const { run } = await r.json();
        const d = run.data as {
          candidates: { id: number; name: string; homeGroup?: string; popularity?: number }[];
          wardPopularity?: Record<string, Record<number, number>>;
          wardVotes: WardVotes[];
          result: SimulationResult;
        };
        setNames(d.candidates.map((c) => ({ id: c.id, name: c.name })));
        setHomeGroup(Object.fromEntries(d.candidates.map((c) => [c.id, c.homeGroup ?? ""])));
        setDefaultPop(Object.fromEntries(d.candidates.map((c) => [c.id, c.popularity ?? DEFAULT_POPULARITY])));
        setWardPop(d.wardPopularity ?? {});
        setWardVotes(d.wardVotes);
        setErrors([]);
        setResult(d.result);
        setVisibleRounds(d.result.rounds.length);
        setOpenRounds(d.result.rounds.map((_, i) => `round-${i + 1}`));
        setOpenedRun(run);
        setRunStatus("");
        window.scrollTo({ top: 0 });
      } catch {
        setRunStatus("Could not open that session.");
      }
    },
    [candidateCount, electorate.slug, router]
  );

  useEffect(() => {
    loadRuns();
    if (initialRunId) {
      openRun(initialRunId, candidateCount);
      return;
    }
    (async () => {
      try {
        const r = await fetch(`/api/sim/setup?electorate=${encodeURIComponent(electorate.slug)}`, { cache: "no-store" });
        if (!r.ok) return;
        const j = await r.json();
        const saved: { name: string; homeGroup: string; popularity?: number }[] = j.candidates ?? [];
        const savedWard: Record<string, (number | null)[]> = j.wardPopularity ?? {};
        if (!saved.length) return;
        setDefaultPop(
          Object.fromEntries(candidateNames.map((c, i) => [c.id, saved[i]?.popularity ?? DEFAULT_POPULARITY]))
        );
        setWardPop(
          Object.fromEntries(
            Object.entries(savedWard).map(([wardId, arr]) => [
              wardId,
              Object.fromEntries(
                candidateNames
                  .map((c, i) => [c.id, arr[i]] as const)
                  .filter((e): e is readonly [number, number] => typeof e[1] === "number")
              ),
            ])
          )
        );
        setNames((prev) => prev.map((n, i) => (saved[i]?.name ? { ...n, name: saved[i].name } : n)));
        setHomeGroup(
          Object.fromEntries(candidateNames.map((c, i) => [c.id, saved[i]?.homeGroup ?? ""]))
        );
        setSetupStatus("saved");
      } catch {}
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function deleteSavedRun(run: RunSummary) {
    if (!confirm(`Delete the saved session won by ${run.winnerName}?`)) return;
    const r = await fetch(`/api/sim/runs/${run.id}`, { method: "DELETE" });
    if (r.ok) setSavedRuns((prev) => prev?.filter((x) => x.id !== run.id) ?? null);
  }

  async function saveRunToServer(simResult: SimulationResult) {
    setRunStatus("Saving this session…");
    try {
      const r = await fetch("/api/sim/runs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          electorate: electorate.slug,
          candidates: names.map((n) => ({
            id: n.id,
            name: n.name,
            homeGroup: homeGroup[n.id] ?? "",
            popularity: defaultPop[n.id] ?? DEFAULT_POPULARITY,
          })),
          wardPopularity: wardPop,
          wardVotes,
          result: simResult,
        }),
      });
      if (!r.ok) throw new Error();
      setRunStatus("Session saved. Reopen it any time from Saved sessions.");
      loadRuns();
    } catch {
      setRunStatus("This session could not be saved.");
    }
  }

  const getWardInvalidTotal = useCallback(
    (wardId: string) => {
      const wv = wardVotes.find((w) => w.wardId === wardId);
      return wv ? Object.values(wv.invalid).reduce((a, b) => a + b, 0) : 0;
    },
    [wardVotes]
  );

  const isWardDisputed = useCallback(
    (wardId: string) => {
      const ward = allWards.find((w) => w.id === wardId);
      const invalidTotal = getWardInvalidTotal(wardId);
      return ward ? invalidTotal >= ward.registeredVoters : false;
    },
    [allWards, getWardInvalidTotal]
  );

  function updateWardPref(
    wardId: string,
    pref: "first" | "second" | "third" | "invalid",
    candidateId: number,
    value: number
  ) {
    setWardVotes((prev) =>
      prev.map((wv) =>
        wv.wardId === wardId
          ? { ...wv, [pref]: { ...wv[pref], [candidateId]: Math.max(0, value) } }
          : wv
      )
    );
  }

  // Total invalid votes across all wards
  const totalInvalid = useMemo(
    () => wardVotes.reduce((s, wv) => s + Object.values(wv.invalid).reduce((a, b) => a + b, 0), 0),
    [wardVotes]
  );

  // Count of fully disputed wards
  const disputedWardCount = useMemo(
    () => allWards.filter((w) => isWardDisputed(w.id)).length,
    [allWards, isWardDisputed]
  );

  // Aggregate across all wards (excluding disputed wards)
  const aggregated = useMemo(() => {
    const first: Record<number, number> = {};
    const second: Record<number, number> = {};
    const third: Record<number, number> = {};
    const invalid: Record<number, number> = {};
    for (const c of candidateNames) {
      first[c.id] = 0;
      second[c.id] = 0;
      third[c.id] = 0;
      invalid[c.id] = 0;
    }
    for (const wv of wardVotes) {
      if (isWardDisputed(wv.wardId)) continue; // skip disputed wards
      for (const c of candidateNames) {
        first[c.id] += wv.first[c.id] ?? 0;
        second[c.id] += wv.second[c.id] ?? 0;
        third[c.id] += wv.third[c.id] ?? 0;
        invalid[c.id] += wv.invalid[c.id] ?? 0;
      }
    }
    return { first, second, third, invalid };
  }, [wardVotes, candidateNames, isWardDisputed]);

  const totalFirst = Object.values(aggregated.first).reduce((a, b) => a + b, 0);
  const totalSecond = Object.values(aggregated.second).reduce((a, b) => a + b, 0);
  const totalThird = Object.values(aggregated.third).reduce((a, b) => a + b, 0);
  // Valid voter target = total registered minus invalid votes
  const totalTarget = electorate.totalRegisteredVoters - totalInvalid;

  const getWardPrefTotal = useCallback(
    (wardId: string, pref: "first" | "second" | "third") => {
      const wv = wardVotes.find((w) => w.wardId === wardId);
      return wv ? Object.values(wv[pref]).reduce((a, b) => a + b, 0) : 0;
    },
    [wardVotes]
  );

  function randomFillAllWards() {
    const tribal =
      tribalGroups && tribalActive
        ? makeTribalFill(tribalGroups, homeGroup, candidateNames.map((c) => c.id), popOf)
        : null;
    setWardVotes(
      allWards.map((ward) => {
        const rv = ward.registeredVoters;
        const n = candidateCount;

        // Random invalid votes per candidate: ~80% chance of 0 for the ward
        const invalidPerCandidate: Record<number, number> = {};
        let totalInv = 0;
        if (Math.random() > 0.8) {
          // Generate random invalid count per candidate
          const invTotal = Math.random() < 0.02 ? rv : Math.floor(Math.random() * 0.15 * rv);
          const invSplit = randomSplitTotal(invTotal, n);
          candidateNames.forEach((c, i) => {
            invalidPerCandidate[c.id] = invSplit[i];
            totalInv += invSplit[i];
          });
        } else {
          candidateNames.forEach((c) => { invalidPerCandidate[c.id] = 0; });
        }

        const validVoters = Math.max(0, rv - totalInv);

        // If ward is disputed (invalid >= registered), zero out all votes
        if (validVoters === 0) {
          return {
            wardId: ward.id,
            first: Object.fromEntries(candidateNames.map((c) => [c.id, 0])),
            second: Object.fromEntries(candidateNames.map((c) => [c.id, 0])),
            third: Object.fromEntries(candidateNames.map((c) => [c.id, 0])),
            invalid: invalidPerCandidate,
          };
        }

        if (tribal) {
          const first = tribal.first(ward.id, validVoters);
          const { second, third } = tribal.prefs(ward.id, first);
          return { wardId: ward.id, first, second, third, invalid: invalidPerCandidate };
        }

        const pop = (id: number) => popOf(ward.id, id) / 100;
        const firstVotes = weightedSplit(
          validVoters,
          candidateNames.map((c) => (Math.random() * Math.random() + 0.05) * pop(c.id))
        );
        const secondVotes: Record<number, number> = {};
        const thirdVotes: Record<number, number> = {};
        for (const c of candidateNames) {
          secondVotes[c.id] = 0;
          thirdVotes[c.id] = 0;
        }
        for (let ci = 0; ci < n; ci++) {
          const cId = candidateNames[ci].id;
          const otherIds = candidateNames.filter((o) => o.id !== cId).map((o) => o.id);
          const secondSplit = weightedSplit(firstVotes[ci], otherIds.map((o) => (Math.random() + 0.1) * pop(o)));
          const thirdSplit = weightedSplit(firstVotes[ci], otherIds.map((o) => (Math.random() + 0.1) * pop(o)));
          otherIds.forEach((oId, i) => {
            secondVotes[oId] += secondSplit[i];
            thirdVotes[oId] += thirdSplit[i];
          });
        }
        return { wardId: ward.id, first: Object.fromEntries(candidateNames.map((c, i) => [c.id, firstVotes[i]])), second: secondVotes, third: thirdVotes, invalid: invalidPerCandidate };
      })
    );
  }

  function runSimulation() {
    const wardErrors: string[] = [];
    for (const ward of allWards) {
      const wv = wardVotes.find((w) => w.wardId === ward.id);
      if (!wv) continue;

      // If ward is disputed (invalid votes >= registered voters), skip validation
      if (isWardDisputed(ward.id)) continue;

      const rv = ward.registeredVoters;
      const wardInvTotal = Object.values(wv.invalid).reduce((a, b) => a + b, 0);
      const f = Object.values(wv.first).reduce((a, b) => a + b, 0);
      const s = Object.values(wv.second).reduce((a, b) => a + b, 0);
      const t = Object.values(wv.third).reduce((a, b) => a + b, 0);
      // Rule: 1st pref + invalid = registered voters
      if (f + wardInvTotal !== rv) {
        wardErrors.push(`${ward.name}: 1st pref (${f.toLocaleString()}) + invalid (${wardInvTotal.toLocaleString()}) must equal registered voters (${rv.toLocaleString()})`);
      }
      // Rule: 2nd and 3rd only count for valid 1st pref votes
      if (s !== f) {
        wardErrors.push(`${ward.name}: 2nd pref total (${s.toLocaleString()}) must equal valid 1st pref total (${f.toLocaleString()})`);
      }
      if (t !== f) {
        wardErrors.push(`${ward.name}: 3rd pref total (${t.toLocaleString()}) must equal valid 1st pref total (${f.toLocaleString()})`);
      }
    }
    if (wardErrors.length > 0) {
      setErrors(wardErrors.slice(0, 10));
      if (wardErrors.length > 10) setErrors((p) => [...p, `...and ${wardErrors.length - 10} more`]);
      setResult(null);
      return;
    }
    setErrors([]);

    // Convert aggregated ward 2nd/3rd counts to percentage distributions
    const inputs: CandidateVoteInput[] = candidateNames.map((c) => {
      const firstTotal = aggregated.first[c.id];
      const otherIds = candidateNames.filter((o) => o.id !== c.id).map((o) => o.id);

      // For candidate c, the 2nd pref distribution = how many of c's 1st-pref voters
      // chose each other candidate as 2nd pref.
      // We compute this from the ward data: for each ward, candidate c's 1st-pref votes
      // contribute to 2nd-pref counts for others proportionally.
      // Simplified: use the aggregated 2nd pref counts to derive percentages.
      const total2nd = otherIds.reduce((s, oId) => s + (aggregated.second[oId] ?? 0), 0);
      const total3rd = otherIds.reduce((s, oId) => s + (aggregated.third[oId] ?? 0), 0);

      const secondDist: Record<number, number> = {};
      const thirdDist: Record<number, number> = {};
      for (const oId of otherIds) {
        secondDist[oId] = total2nd > 0 ? ((aggregated.second[oId] ?? 0) / total2nd) * 100 : 0;
        thirdDist[oId] = total3rd > 0 ? ((aggregated.third[oId] ?? 0) / total3rd) * 100 : 0;
      }

      return {
        candidateId: c.id,
        candidateName: names.find((n) => n.id === c.id)?.name ?? c.name,
        firstPrefVotes: firstTotal,
        secondPrefDistribution: secondDist,
        thirdPrefDistribution: thirdDist,
      };
    });

    const candidates: Candidate[] = inputs.map((inp) => ({
      id: inp.candidateId,
      name: inp.candidateName,
      color: CANDIDATE_COLORS[(inp.candidateId - 1) % CANDIDATE_COLORS.length],
    }));

    const ballots = generateBallots(inputs);
    const simResult = runLPVCount(candidates, ballots);
    setResult(simResult);
    setOpenedRun(null);
    saveRunToServer(simResult);
    setVisibleRounds(1);
    setOpenRounds(["round-1"]);
  }

  function showNextRound() {
    if (result && visibleRounds < result.rounds.length) {
      const next = visibleRounds + 1;
      setVisibleRounds(next);
      setOpenRounds((prev) => [...prev, `round-${next}`]);
    }
  }

  const allRoundsVisible = result !== null && visibleRounds >= result.rounds.length;
  const currentRound = result ? result.rounds[visibleRounds - 1] : null;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-2 text-sm text-zinc-500">
        <Link href="/open" className="hover:text-zinc-900">Open Seats</Link>
        {" / "}
        <Link href={`/electorate/${electorate.slug}`} className="hover:text-zinc-900">
          {electorate.name}
        </Link>
        {" / "}
        <span className="text-zinc-900">Ward-by-Ward Simulation</span>
      </div>

      <h1 className="text-2xl font-bold text-zinc-900 mb-1">
        Ward-by-Ward Simulation &mdash; {electorate.name}
      </h1>
      <p className="text-zinc-600 mb-6">
        {candidateCount} candidates &middot;{" "}
        {electorate.totalRegisteredVoters.toLocaleString()} registered voters &middot;{" "}
        {llgData.llgs.length} LLGs &middot; {allWards.length} wards
        {totalInvalid > 0 && (
          <>
            {" "}&middot;{" "}
            <span className="text-red-600 font-medium">
              {totalInvalid.toLocaleString()} invalid votes
            </span>
            {" "}&middot;{" "}
            <span className="text-green-700 font-medium">
              {totalTarget.toLocaleString()} valid voters
            </span>
          </>
        )}
        {disputedWardCount > 0 && (
          <>
            {" "}&middot;{" "}
            <span className="text-red-700 font-semibold">
              {disputedWardCount} ward{disputedWardCount !== 1 ? "s" : ""} disputed
            </span>
          </>
        )}
      </p>

      {!result && (
        <div className="space-y-6">
          {/* Saved sessions */}
          {savedRuns && savedRuns.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Saved sessions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-zinc-100">
                  {savedRuns.map((r) => (
                    <div key={r.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                      <span className="text-zinc-500 font-mono text-xs w-36">
                        {new Date(r.createdAt.replace(" ", "T") + "Z").toLocaleString()}
                      </span>
                      <span className="font-medium text-zinc-900">{r.winnerName}</span>
                      <span className="text-zinc-600">
                        {r.winnerVotes.toLocaleString()} votes &middot; {r.winnerPct.toFixed(1)}% &middot; round {r.rounds} &middot; {r.candidateCount} candidates
                      </span>
                      <span className="ml-auto flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => openRun(r.id, r.candidateCount)}>
                          Open
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => deleteSavedRun(r)}>
                          Delete
                        </Button>
                      </span>
                    </div>
                  ))}
                </div>
                {runStatus && <p className="mt-2 text-xs text-zinc-500">{runStatus}</p>}
              </CardContent>
            </Card>
          )}

          {/* Candidate Names */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Candidates</CardTitle>
              <Button variant="outline" size="sm" onClick={randomFillAllWards}>
                Random Fill All Wards
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {names.map((c) => (
                  <div key={c.id} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: CANDIDATE_COLORS[(c.id - 1) % CANDIDATE_COLORS.length] }}
                    />
                    <Input
                      value={c.name}
                      onChange={(e) => {
                        const next = names.map((n) => (n.id === c.id ? { ...n, name: e.target.value } : n));
                        setNames(next);
                        persistSetup();
                      }}
                      className="text-sm"
                    />
                  </div>
                  {tribalGroups && (
                    <select
                      aria-label={`Home tribal group for ${c.name}`}
                      value={homeGroup[c.id] ?? ""}
                      onChange={(e) => {
                        const next = { ...homeGroup, [c.id]: e.target.value };
                        setHomeGroup(next);
                        persistSetup();
                      }}
                      className="ml-5 w-[calc(100%-1.25rem)] h-8 rounded-md border border-zinc-200 bg-white px-2 text-sm text-zinc-800"
                    >
                      <option value="">Home group: not set</option>
                      {tribalGroups.groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} ({g.wardIds.length} wards)
                        </option>
                      ))}
                    </select>
                  )}
                  <label className="ml-5 flex items-center gap-2 text-xs text-zinc-600">
                    Popularity, all wards
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      aria-label={`Popularity in all wards for ${c.name}`}
                      className="h-8 w-20 text-sm"
                      value={defaultPop[c.id] ?? DEFAULT_POPULARITY}
                      onChange={(e) => {
                        const v = clampPct(e.target.value);
                        setDefaultPop((prev) => ({ ...prev, [c.id]: v }));
                        // Setting "all wards" replaces this candidate's per-ward values.
                        setWardPop((prev) =>
                          Object.fromEntries(
                            Object.entries(prev).map(([w, m]) => {
                              const { [c.id]: _drop, ...rest } = m;
                              return [w, rest];
                            })
                          )
                        );
                        persistSetup();
                      }}
                    />
                    %
                  </label>
                  </div>
                ))}
              </div>
              {setupStatus && (
                <p className={`mt-3 text-xs ${setupStatus === "error" ? "text-red-600" : "text-zinc-500"}`}>
                  {setupStatus === "saving"
                    ? "Saving candidates…"
                    : setupStatus === "saved"
                      ? "Candidate names and home groups are saved."
                      : "Could not save candidates."}
                </p>
              )}
              {tribalGroups && (
                <p className="mt-4 text-xs text-zinc-500">
                  {tribalActive ? (
                    <>
                      Random Fill uses home groups: in each ward of a group, that group&apos;s
                      candidates take {Math.round(HOME_SHARE_MIN * 100)}&ndash;{Math.round(HOME_SHARE_MAX * 100)}%
                      of the valid votes (always over {Math.round(HOME_SHARE_MIN * 100)}%). The rest, and the
                      2nd and 3rd preferences, go mostly to candidates from nearby groups, scaled by
                      each candidate&apos;s popularity in that ward.
                    </>
                  ) : (
                    <>
                      Set a home tribal group (from SmartVoter) for candidates to make Random Fill
                      favour each candidate in their own area and nearby groups.
                    </>
                  )}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Aggregated Totals Bar */}
          <Card>
            <CardContent className="pt-4 space-y-3">
              {/* 1st Pref + Invalid = Registered */}
              <div>
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="font-medium text-zinc-700">1st Preference + Invalid (valid wards)</span>
                  <span className={`font-mono font-semibold ${totalFirst + totalInvalid === totalTarget ? "text-green-600" : "text-amber-600"}`}>
                    {totalFirst.toLocaleString()} + {totalInvalid.toLocaleString()} = {(totalFirst + totalInvalid).toLocaleString()} / {totalTarget.toLocaleString()}
                    {totalFirst + totalInvalid === totalTarget && " \u2713"}
                  </span>
                </div>
                <div className="w-full bg-zinc-100 rounded-full h-2">
                  <div className="h-2 rounded-full flex overflow-hidden">
                    <div
                      className="h-2 bg-green-500 transition-all"
                      style={{ width: `${Math.min(100, totalTarget > 0 ? (totalFirst / totalTarget) * 100 : 0)}%` }}
                    />
                    {totalInvalid > 0 && (
                      <div
                        className="h-2 bg-red-400 transition-all"
                        style={{ width: `${Math.min(100 - (totalTarget > 0 ? (totalFirst / totalTarget) * 100 : 0), totalTarget > 0 ? (totalInvalid / totalTarget) * 100 : 0)}%` }}
                      />
                    )}
                  </div>
                </div>
              </div>
              {disputedWardCount > 0 && (
                <div className="text-xs text-red-600 font-medium">
                  {disputedWardCount} ward{disputedWardCount !== 1 ? "s" : ""} fully disputed and excluded from count
                </div>
              )}
              {/* 2nd/3rd Prefs = valid 1st prefs only (no invalid counted) */}
              {([
                { label: "2nd Preference", total: totalSecond },
                { label: "3rd Preference", total: totalThird },
              ] as const).map(({ label, total }) => (
                <div key={label}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="font-medium text-zinc-700">Total {label} (= valid 1st prefs)</span>
                    <span className={`font-mono font-semibold ${total === totalFirst ? "text-green-600" : total > totalFirst ? "text-red-600" : "text-amber-600"}`}>
                      {total.toLocaleString()} / {totalFirst.toLocaleString()}
                      {total === totalFirst && " \u2713"}
                    </span>
                  </div>
                  <div className="w-full bg-zinc-100 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full transition-all ${total === totalFirst ? "bg-green-500" : total > totalFirst ? "bg-red-500" : "bg-amber-500"}`}
                      style={{ width: `${Math.min(100, totalFirst > 0 ? (total / totalFirst) * 100 : 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Ward-by-Ward Vote Entry with 1st, 2nd, 3rd columns */}
          <Card>
            <CardHeader>
              <CardTitle>Ward Vote Data</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-zinc-600 mb-4">
                For each ward, enter the <strong>1st pref</strong> and <strong>Invalid</strong> votes
                per candidate. Each candidate&apos;s 1st pref + invalid must add up to the ward total.
                The <strong>2nd</strong> and <strong>3rd</strong> preferences are only counted for
                valid 1st preference votes (not invalid). If total invalid equals registered voters,
                the ward is marked <strong>disputed</strong> and excluded from the count.
              </p>
              <Accordion multiple>
                {llgData.llgs.map((llg) => {
                  const llgTotal = llg.wards.reduce((s, w) => s + w.registeredVoters, 0);
                  const llgFirstTotal = llg.wards.reduce((s, w) => s + getWardPrefTotal(w.id, "first"), 0);
                  const llgInvTotal = llg.wards.reduce((s, w) => s + getWardInvalidTotal(w.id), 0);
                  const llgAllocated = llgFirstTotal + llgInvTotal;
                  const llgMatch = llgAllocated === llgTotal;

                  return (
                    <AccordionItem key={llg.id} value={llg.id}>
                      <AccordionTrigger className="text-left">
                        <div className="flex items-center gap-3 flex-1 mr-4">
                          <span className="font-medium">{llg.name}</span>
                          <span className="text-xs text-zinc-500">{llg.wards.length} wards</span>
                          <span className={`text-xs font-mono ml-auto ${llgMatch ? "text-green-600" : "text-amber-600"}`}>
                            {llgAllocated.toLocaleString()} / {llgTotal.toLocaleString()}
                            {llgMatch && " \u2713"}
                          </span>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="space-y-6">
                          {llg.wards.map((ward) => {
                            const wv = wardVotes.find((w) => w.wardId === ward.id);
                            const wFirst = getWardPrefTotal(ward.id, "first");
                            const wSecond = getWardPrefTotal(ward.id, "second");
                            const wThird = getWardPrefTotal(ward.id, "third");
                            const rv = ward.registeredVoters;
                            const wardInvTotal = getWardInvalidTotal(ward.id);
                            const disputed = isWardDisputed(ward.id);
                            // 1st + invalid must = registered; 2nd/3rd must = 1st (valid only)
                            const firstPlusInv = wFirst + wardInvTotal;
                            const firstMatch = firstPlusInv === rv;
                            const secondMatch = wSecond === wFirst;
                            const thirdMatch = wThird === wFirst;
                            const allMatch = !disputed && firstMatch && secondMatch && thirdMatch;

                            return (
                              <div key={ward.id} className={`border rounded-lg p-3 space-y-3 ${disputed ? "border-red-400 bg-red-50/50" : ""}`}>
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-semibold text-zinc-800">{ward.name}</span>
                                    <span className="text-xs text-zinc-500">({rv.toLocaleString()} registered)</span>
                                    {disputed && (
                                      <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                                        DISPUTED
                                      </Badge>
                                    )}
                                  </div>
                                  {!disputed && (
                                    <div className="flex gap-3 text-xs font-mono flex-wrap">
                                      <span className={firstMatch ? "text-green-600" : "text-amber-600"}>
                                        1st+Inv: {firstPlusInv.toLocaleString()}/{rv.toLocaleString()}{firstMatch && " \u2713"}
                                      </span>
                                      <span className={secondMatch ? "text-green-600" : "text-amber-600"}>
                                        2nd: {wSecond.toLocaleString()}/{wFirst.toLocaleString()}{secondMatch && " \u2713"}
                                      </span>
                                      <span className={thirdMatch ? "text-green-600" : "text-amber-600"}>
                                        3rd: {wThird.toLocaleString()}/{wFirst.toLocaleString()}{thirdMatch && " \u2713"}
                                      </span>
                                      {allMatch && <span className="text-green-600 font-semibold">\u2713</span>}
                                    </div>
                                  )}
                                  {disputed && (
                                    <span className="text-xs text-red-600 font-semibold">
                                      All votes in this ward are invalid / disputed
                                    </span>
                                  )}
                                </div>
                                <div className="overflow-x-auto">
                                  <Table>
                                    <TableHeader>
                                      <TableRow>
                                        <TableHead className="min-w-[120px]">Candidate</TableHead>
                                        <TableHead className="text-right w-24">1st Pref</TableHead>
                                        <TableHead className="text-right w-24">2nd Pref</TableHead>
                                        <TableHead className="text-right w-24">3rd Pref</TableHead>
                                        <TableHead className="text-right w-24 text-red-700">Invalid</TableHead>
                                        <TableHead className="text-right w-28 text-indigo-700" title="Share of the remainder and of 2nd/3rd preferences in Random Fill">Popularity %</TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {names.map((c) => (
                                        <TableRow key={c.id}>
                                          <TableCell>
                                            <div className="flex items-center gap-2">
                                              <div
                                                className="w-2 h-2 rounded-full shrink-0"
                                                style={{ backgroundColor: CANDIDATE_COLORS[(c.id - 1) % CANDIDATE_COLORS.length] }}
                                              />
                                              <span className="text-xs font-medium">{c.name}</span>
                                            </div>
                                          </TableCell>
                                          <TableCell className="text-right">
                                            <Input
                                              type="number"
                                              min={0}
                                              className="w-20 text-sm ml-auto"
                                              value={wv?.first[c.id] || ""}
                                              onChange={(e) => updateWardPref(ward.id, "first", c.id, Number(e.target.value) || 0)}
                                              placeholder="0"
                                            />
                                          </TableCell>
                                          <TableCell className="text-right">
                                            <Input
                                              type="number"
                                              min={0}
                                              className="w-20 text-sm ml-auto"
                                              value={wv?.second[c.id] || ""}
                                              onChange={(e) => updateWardPref(ward.id, "second", c.id, Number(e.target.value) || 0)}
                                              placeholder="0"
                                            />
                                          </TableCell>
                                          <TableCell className="text-right">
                                            <Input
                                              type="number"
                                              min={0}
                                              className="w-20 text-sm ml-auto"
                                              value={wv?.third[c.id] || ""}
                                              onChange={(e) => updateWardPref(ward.id, "third", c.id, Number(e.target.value) || 0)}
                                              placeholder="0"
                                            />
                                          </TableCell>
                                          <TableCell className="text-right">
                                            <Input
                                              type="number"
                                              min={0}
                                              className="w-20 text-sm ml-auto border-red-200 text-red-700"
                                              value={wv?.invalid[c.id] || ""}
                                              onChange={(e) => updateWardPref(ward.id, "invalid", c.id, Number(e.target.value) || 0)}
                                              placeholder="0"
                                            />
                                          </TableCell>
                                          <TableCell className="text-right">
                                            <Input
                                              type="number"
                                              min={0}
                                              max={100}
                                              aria-label={`Popularity of ${c.name} in ${ward.name}`}
                                              className={`w-20 text-sm ml-auto border-indigo-200 text-indigo-700 ${wardPop[ward.id]?.[c.id] !== undefined ? "font-semibold" : ""}`}
                                              value={popOf(ward.id, c.id)}
                                              onChange={(e) => {
                                                const v = clampPct(e.target.value);
                                                setWardPop((prev) => ({ ...prev, [ward.id]: { ...(prev[ward.id] ?? {}), [c.id]: v } }));
                                                persistSetup();
                                              }}
                                            />
                                          </TableCell>
                                        </TableRow>
                                      ))}
                                      <TableRow className="border-t font-semibold text-xs">
                                        <TableCell>Total</TableCell>
                                        <TableCell className="text-right font-mono">
                                          {wFirst.toLocaleString()}
                                        </TableCell>
                                        <TableCell className={`text-right font-mono ${secondMatch ? "text-green-600" : "text-amber-600"}`}>
                                          {wSecond.toLocaleString()}
                                        </TableCell>
                                        <TableCell className={`text-right font-mono ${thirdMatch ? "text-green-600" : "text-amber-600"}`}>
                                          {wThird.toLocaleString()}
                                        </TableCell>
                                        <TableCell className="text-right font-mono text-red-700">
                                          {wardInvTotal > 0 ? wardInvTotal.toLocaleString() : 0}
                                        </TableCell>
                                        <TableCell />
                                      </TableRow>
                                      <TableRow className="text-xs bg-zinc-50">
                                        <TableCell className="font-medium text-zinc-600">1st + Invalid</TableCell>
                                        <TableCell colSpan={3} className={`text-right font-mono font-semibold ${firstMatch ? "text-green-600" : "text-red-600"}`}>
                                          {wFirst.toLocaleString()} + {wardInvTotal.toLocaleString()} = {firstPlusInv.toLocaleString()} / {rv.toLocaleString()}
                                          {firstMatch && " \u2713"}
                                        </TableCell>
                                        <TableCell />
                                        <TableCell />
                                      </TableRow>
                                    </TableBody>
                                  </Table>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            </CardContent>
          </Card>

          {/* Aggregated Summary Table */}
          <Card>
            <CardHeader>
              <CardTitle>Aggregated Summary (All Wards)</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Candidate</TableHead>
                    <TableHead className="text-right">Total 1st Pref</TableHead>
                    <TableHead className="text-right text-red-700">Invalid</TableHead>
                    <TableHead className="text-right">Total 2nd Pref</TableHead>
                    <TableHead className="text-right">Total 3rd Pref</TableHead>
                    <TableHead className="text-right">% (1st)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {names.map((c) => {
                    const f = aggregated.first[c.id];
                    const inv = aggregated.invalid[c.id];
                    const s = aggregated.second[c.id];
                    const t = aggregated.third[c.id];
                    const pct = totalFirst > 0 ? (f / totalFirst) * 100 : 0;
                    return (
                      <TableRow key={c.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: CANDIDATE_COLORS[(c.id - 1) % CANDIDATE_COLORS.length] }}
                            />
                            <span className="font-medium">{c.name}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono">{f.toLocaleString()}</TableCell>
                        <TableCell className="text-right font-mono text-red-600">{inv > 0 ? inv.toLocaleString() : "-"}</TableCell>
                        <TableCell className="text-right font-mono">{s.toLocaleString()}</TableCell>
                        <TableCell className="text-right font-mono">{t.toLocaleString()}</TableCell>
                        <TableCell className="text-right font-mono">{pct.toFixed(1)}%</TableCell>
                      </TableRow>
                    );
                  })}
                  <TableRow className="border-t-2 font-semibold">
                    <TableCell>Total</TableCell>
                    <TableCell className={`text-right font-mono ${totalFirst + totalInvalid === totalTarget ? "text-green-600" : "text-red-600"}`}>
                      {totalFirst.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-mono text-red-700">
                      {totalInvalid.toLocaleString()}
                    </TableCell>
                    <TableCell className={`text-right font-mono ${totalSecond === totalFirst ? "text-green-600" : "text-red-600"}`}>
                      {totalSecond.toLocaleString()}
                      {totalSecond === totalFirst ? " \u2713" : ""}
                    </TableCell>
                    <TableCell className={`text-right font-mono ${totalThird === totalFirst ? "text-green-600" : "text-red-600"}`}>
                      {totalThird.toLocaleString()}
                      {totalThird === totalFirst ? " \u2713" : ""}
                    </TableCell>
                    <TableCell className="text-right text-xs font-normal text-zinc-500">
                      2nd/3rd = 1st pref only
                    </TableCell>
                  </TableRow>
                  <TableRow className="text-xs bg-zinc-50">
                    <TableCell className="font-medium text-zinc-600">1st + Invalid</TableCell>
                    <TableCell colSpan={2} className={`text-right font-mono font-semibold ${totalFirst + totalInvalid === totalTarget ? "text-green-600" : "text-red-600"}`}>
                      {totalFirst.toLocaleString()} + {totalInvalid.toLocaleString()} = {(totalFirst + totalInvalid).toLocaleString()} / {totalTarget.toLocaleString()}
                      {totalFirst + totalInvalid === totalTarget && " \u2713"}
                    </TableCell>
                    <TableCell colSpan={3} className="text-right text-zinc-500">
                      Invalid votes not counted for 2nd/3rd preferences
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {errors.length > 0 && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="font-medium text-red-800 mb-2">Please fix the following errors:</p>
              <ul className="list-disc ml-4 text-sm text-red-700 space-y-1">
                {errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <Button
            className="w-full bg-png-red hover:bg-png-red/90 text-white text-lg py-6"
            onClick={runSimulation}
          >
            Run LPV Count
          </Button>
        </div>
      )}

      {/* Results Section */}
      {result && visibleRounds > 0 && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>
                Round-by-Round Results
                <span className="ml-2 text-sm font-normal text-zinc-500">
                  (Round {visibleRounds} of {result.rounds.length})
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Accordion multiple value={openRounds} onValueChange={(val) => setOpenRounds(val as string[])}>
                {result.rounds.slice(0, visibleRounds).map((round) => {
                  const isWinningRound = round.winnerId !== null;
                  const showTransfers = round.roundNumber > 1;
                  const totalLive = Object.values(round.tallies).reduce((a, b) => a + b, 0);
                  const grandTotal = totalLive + round.totalExhausted;
                  const balances = grandTotal === result.totalFormalVotes;

                  return (
                    <AccordionItem key={round.roundNumber} value={`round-${round.roundNumber}`}>
                      <AccordionTrigger>
                        <div className="flex items-center gap-3 flex-1 mr-4">
                          <span className="font-semibold">Round {round.roundNumber}</span>
                          {round.eliminatedCandidateId !== null && (
                            <Badge variant="destructive" className="text-xs">
                              Eliminated: {result.candidates.find((c) => c.id === round.eliminatedCandidateId)?.name}
                            </Badge>
                          )}
                          {isWinningRound && (
                            <Badge className="bg-png-gold text-black text-xs">
                              Winner: {result.candidates.find((c) => c.id === round.winnerId)?.name}
                            </Badge>
                          )}
                          <span className="text-xs text-zinc-500 ml-auto">
                            Majority: {round.majorityThreshold.toLocaleString()}
                          </span>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Candidate</TableHead>
                              {showTransfers && (
                                <>
                                  <TableHead className="text-right">Prev.</TableHead>
                                  <TableHead className="text-right">+ Transfer</TableHead>
                                </>
                              )}
                              <TableHead className="text-right">Total</TableHead>
                              <TableHead className="text-right">%</TableHead>
                              <TableHead className="w-32">Progress</TableHead>
                              <TableHead>Status</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {Object.entries(round.tallies)
                              .sort(([, a], [, b]) => b - a)
                              .map(([idStr, votes]) => {
                                const id = Number(idStr);
                                const candidate = result.candidates.find((c) => c.id === id);
                                const pct = totalLive > 0 ? (votes / totalLive) * 100 : 0;
                                const barPct = Math.min(100, (votes / round.majorityThreshold) * 100);
                                const isEliminated = round.eliminatedCandidateId === id;
                                const isWinner = round.winnerId === id;
                                const prevVotes = round.previousTallies[id] ?? 0;
                                const transferred = round.transfersReceived[id] ?? 0;
                                const detail = round.transferDetail?.[id];

                                return (
                                  <TableRow key={id} className={isEliminated ? "bg-red-50" : isWinner ? "bg-green-50" : ""}>
                                    <TableCell>
                                      <div className="flex items-center gap-2">
                                        <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: candidate?.color }} />
                                        <span className="font-medium">{candidate?.name}</span>
                                      </div>
                                    </TableCell>
                                    {showTransfers && (
                                      <>
                                        <TableCell className="text-right font-mono">{prevVotes.toLocaleString()}</TableCell>
                                        <TableCell className="text-right font-mono">
                                          {transferred > 0 ? (
                                            <div>
                                              <span className="text-green-700 font-semibold">+{transferred.toLocaleString()}</span>
                                              <div className="text-[10px] leading-tight mt-0.5 text-zinc-500 font-normal">
                                                {(detail?.second ?? 0) > 0 && <span className="text-blue-600">{detail!.second.toLocaleString()} 2nd</span>}
                                                {(detail?.second ?? 0) > 0 && (detail?.third ?? 0) > 0 && <br />}
                                                {(detail?.third ?? 0) > 0 && <span className="text-purple-600">{detail!.third.toLocaleString()} 3rd</span>}
                                              </div>
                                            </div>
                                          ) : (
                                            <span className="text-zinc-400">0</span>
                                          )}
                                        </TableCell>
                                      </>
                                    )}
                                    <TableCell className="text-right font-mono font-semibold">{votes.toLocaleString()}</TableCell>
                                    <TableCell className="text-right font-mono">{pct.toFixed(1)}%</TableCell>
                                    <TableCell>
                                      <div className="w-full bg-zinc-100 rounded-full h-2.5">
                                        <div className="h-2.5 rounded-full transition-all" style={{ width: `${barPct}%`, backgroundColor: candidate?.color }} />
                                      </div>
                                    </TableCell>
                                    <TableCell>
                                      {isWinner && <Badge className="bg-png-gold text-black">Winner</Badge>}
                                      {isEliminated && <Badge variant="destructive">Eliminated</Badge>}
                                      {!isWinner && !isEliminated && <Badge variant="outline">Active</Badge>}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            <TableRow className="bg-zinc-50">
                              <TableCell><span className="text-zinc-500 font-medium">Exhausted</span></TableCell>
                              {showTransfers && (
                                <>
                                  <TableCell className="text-right font-mono text-zinc-500">{(round.totalExhausted - round.exhausted).toLocaleString()}</TableCell>
                                  <TableCell className="text-right font-mono">
                                    {round.exhausted > 0 ? <span className="text-amber-600">+{round.exhausted.toLocaleString()}</span> : <span className="text-zinc-400">0</span>}
                                  </TableCell>
                                </>
                              )}
                              <TableCell className="text-right font-mono text-zinc-500 font-semibold">{round.totalExhausted.toLocaleString()}</TableCell>
                              <TableCell /><TableCell /><TableCell />
                            </TableRow>
                            <TableRow className="border-t-2 font-semibold">
                              <TableCell>Total</TableCell>
                              {showTransfers && <><TableCell /><TableCell /></>}
                              <TableCell className="text-right font-mono">{grandTotal.toLocaleString()}</TableCell>
                              <TableCell className="text-right font-mono">
                                {balances
                                  ? <span className="text-green-600">= {result.totalFormalVotes.toLocaleString()} &#10003;</span>
                                  : <span className="text-red-600">&#8800; {result.totalFormalVotes.toLocaleString()}</span>}
                              </TableCell>
                              <TableCell colSpan={2}><span className="text-xs font-normal text-zinc-500">Active + exhausted = registered</span></TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>

                        {/* Transfer breakdown explanation */}
                        {round.eliminatedCandidateId !== null && (() => {
                          const elimName = result.candidates.find((c) => c.id === round.eliminatedCandidateId)?.name;
                          const prevEliminated = result.rounds
                            .filter((r) => r.roundNumber < round.roundNumber && r.eliminatedCandidateId !== null)
                            .map((r) => result.candidates.find((c) => c.id === r.eliminatedCandidateId)?.name)
                            .filter(Boolean);

                          const transferRows = Object.entries(round.transferDetail ?? {})
                            .filter(([, d]) => d.second > 0 || d.third > 0)
                            .map(([idStr, d]) => ({
                              name: result.candidates.find((c) => c.id === Number(idStr))?.name ?? `#${idStr}`,
                              second: d.second,
                              third: d.third,
                            }))
                            .sort((a, b) => (b.second + b.third) - (a.second + a.third));

                          return (
                            <div className="mt-3 text-sm text-zinc-600 bg-zinc-50 rounded-lg p-3 space-y-2">
                              <p>
                                <span className="font-medium">{elimName}</span> eliminated
                                with {round.tallies[round.eliminatedCandidateId!]?.toLocaleString()} votes.{" "}
                                <span className="text-green-700 font-medium">{round.redistributed.toLocaleString()}</span> redistributed.
                                {round.exhausted > 0 && (
                                  <> <span className="text-amber-700 font-medium">{round.exhausted.toLocaleString()}</span> exhausted.</>
                                )}
                              </p>
                              {transferRows.length > 0 && (
                                <div className="border-t pt-2 space-y-1.5">
                                  <p className="text-xs font-semibold text-zinc-700">Transfer breakdown:</p>
                                  {transferRows.map((row) => (
                                    <div key={row.name} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-xs">
                                      <span className="font-medium text-zinc-800 min-w-24">{row.name}:</span>
                                      {row.second > 0 && (
                                        <span className="text-blue-600">
                                          +{row.second.toLocaleString()} as 2nd pref
                                          <span className="text-zinc-400"> from {elimName}</span>
                                        </span>
                                      )}
                                      {row.third > 0 && (
                                        <span className="text-purple-600">
                                          +{row.third.toLocaleString()} as 3rd pref
                                          <span className="text-zinc-400">
                                            {" "}from {prevEliminated.length > 0
                                              ? `${prevEliminated.join("/")} voters via ${elimName}`
                                              : elimName}
                                          </span>
                                        </span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        {/* Winner explanation */}
                        {isWinningRound && showTransfers && (
                          <div className="mt-3 text-sm bg-green-50 border border-green-200 rounded-lg p-3">
                            <p>
                              After redistribution, <span className="font-semibold text-green-800">
                                {result.candidates.find((c) => c.id === round.winnerId)?.name}
                              </span> reaches {Object.values(round.tallies).reduce((max, v) => Math.max(max, v), 0).toLocaleString()} votes,
                              exceeding the majority threshold of {round.majorityThreshold.toLocaleString()}.
                            </p>
                          </div>
                        )}
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            </CardContent>
          </Card>

          {!allRoundsVisible && (
            <Button className="w-full bg-png-red hover:bg-png-red/90 text-white text-lg py-6" onClick={showNextRound}>
              {currentRound?.eliminatedCandidateId !== null
                ? `Next Count (Round ${visibleRounds + 1} — redistribute ${result.candidates.find((c) => c.id === currentRound?.eliminatedCandidateId)?.name}'s votes)`
                : `Next Count (Round ${visibleRounds + 1})`}
            </Button>
          )}

          {allRoundsVisible && (
            <Card className="border-2 border-png-gold bg-gradient-to-r from-png-gold/10 to-transparent">
              <CardContent className="py-8 text-center">
                <p className="text-sm font-medium text-zinc-500 mb-1">Winner</p>
                <h2 className="text-3xl font-bold text-zinc-900">
                  {result.candidates.find((c) => c.id === result.winnerId)?.name}
                </h2>
                <div className="mt-3 flex items-center justify-center gap-4 text-sm">
                  <Badge variant="secondary" className="text-base px-3 py-1">{result.winnerVotes.toLocaleString()} votes</Badge>
                  <Badge variant="secondary" className="text-base px-3 py-1">{result.winnerPercentage.toFixed(1)}%</Badge>
                  <Badge variant="secondary" className="text-base px-3 py-1">Won in Round {result.rounds.length}</Badge>
                </div>
                <p className="mt-3 text-sm text-zinc-500">
                  Total formal votes: {result.totalFormalVotes.toLocaleString()} &middot;
                  Exhausted: {result.rounds[result.rounds.length - 1].totalExhausted.toLocaleString()}
                  {totalInvalid > 0 && <> &middot; Invalid: {totalInvalid.toLocaleString()}</>}
                  {disputedWardCount > 0 && <> &middot; Disputed wards: {disputedWardCount}</>}
                </p>
              </CardContent>
            </Card>
          )}

          <div className="flex gap-4">
            <Button variant="outline" onClick={() => { setResult(null); setVisibleRounds(0); setOpenRounds([]); }}>
              Modify Inputs
            </Button>
            <Link href={`/electorate/${electorate.slug}`}>
              <Button variant="outline">Back to Electorate</Button>
            </Link>
            <span className="self-center text-sm text-zinc-500">
              {openedRun
                ? `Saved session from ${new Date(openedRun.createdAt.replace(" ", "T") + "Z").toLocaleString()}`
                : runStatus}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
