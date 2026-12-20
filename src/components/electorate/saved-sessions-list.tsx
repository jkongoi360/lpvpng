"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export type SavedRun = {
  id: number;
  candidateCount: number;
  winnerName: string;
  winnerVotes: number;
  winnerPct: number;
  rounds: number;
  createdAt: string;
};

// Completed ward-by-ward counts for this electorate, newest first.
export function SavedSessionsList({ slug, runs }: { slug: string; runs: SavedRun[] }) {
  const [list, setList] = useState(runs);

  async function remove(r: SavedRun) {
    if (!confirm(`Delete the saved session won by ${r.winnerName}?`)) return;
    const res = await fetch(`/api/sim/runs/${r.id}`, { method: "DELETE" });
    if (res.ok) setList((prev) => prev.filter((x) => x.id !== r.id));
    else alert("Could not delete that session.");
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-12">
      <Card>
        <CardHeader>
          <CardTitle>Saved sessions</CardTitle>
        </CardHeader>
        <CardContent>
          {list.length === 0 ? (
            <p className="text-sm text-zinc-500">
              No saved sessions yet. Every ward-by-ward count you run is saved here.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {list.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                  <span className="w-44 font-mono text-xs text-zinc-500">
                    {new Date(r.createdAt.replace(" ", "T") + "Z").toLocaleString()}
                  </span>
                  <span className="font-medium text-zinc-900">Winner: {r.winnerName}</span>
                  <span className="text-zinc-600">
                    {r.winnerVotes.toLocaleString()} votes &middot; {r.winnerPct.toFixed(1)}% &middot;
                    won in round {r.rounds} &middot; {r.candidateCount} candidates
                  </span>
                  <span className="ml-auto flex gap-2">
                    <Link href={`/electorate/${slug}/simulate-wards?candidates=${r.candidateCount}&run=${r.id}`}>
                      <Button variant="outline" size="sm">Open</Button>
                    </Link>
                    <Button variant="outline" size="sm" onClick={() => remove(r)}>
                      Delete
                    </Button>
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
