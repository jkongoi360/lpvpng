import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PROGRAMS } from "@/data/programs";

export const metadata: Metadata = { title: "Impact Programs & Projects" };

export default function ProgramsPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-zinc-900 mb-2">
        Impact Programs &amp; Projects
      </h1>
      <p className="text-zinc-600 mb-8">
        Programs and projects proposed for the electorate, with the research and plans behind them.
      </p>
      <div className="grid gap-6 sm:grid-cols-2">
        {PROGRAMS.map((p) => (
          <Link key={p.slug} href={`/programs/${p.slug}`} className="group">
            <Card className="h-full transition-shadow group-hover:shadow-md">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <CardTitle className="text-xl group-hover:text-png-red">{p.title}</CardTitle>
                  <Badge variant="secondary">{p.status}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-zinc-600">
                <p>{p.summary}</p>
                <p className="text-xs text-zinc-500">{p.version}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
