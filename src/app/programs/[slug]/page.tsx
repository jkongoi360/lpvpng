import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getProgram, type Block } from "@/data/programs";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const p = getProgram((await params).slug);
  return { title: p ? p.title : "Program not found" };
}

function Lead({ lead }: { lead?: string }) {
  return lead ? <strong className="text-zinc-900">{lead} </strong> : null;
}

function BlockView({ b }: { b: Block }) {
  switch (b.type) {
    case "h3":
      return <h3 className="pt-2 text-base font-semibold text-zinc-900">{b.text}</h3>;
    case "p":
      return (
        <p>
          <Lead lead={b.lead} />
          {b.text}
        </p>
      );
    case "list":
      return (
        <ul className="list-disc space-y-2 pl-5">
          {b.items.map((it, i) => (
            <li key={i}>
              <Lead lead={it.lead} />
              {it.text}
            </li>
          ))}
        </ul>
      );
    case "table":
      return (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                {b.head.map((h) => (
                  <TableHead key={h} className="whitespace-nowrap">
                    {h}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {b.rows.map((r, i) => (
                <TableRow key={i}>
                  {r.map((c, j) => (
                    <TableCell
                      key={j}
                      className={`align-top whitespace-normal ${j === 0 ? "font-medium text-zinc-900" : ""}`}
                    >
                      {c}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      );
  }
}

export default async function ProgramPage({ params }: { params: Promise<{ slug: string }> }) {
  const program = getProgram((await params).slug);
  if (!program) notFound();

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-2 text-sm text-zinc-500">
        <Link href="/programs" className="hover:text-zinc-900">
          Impact Programs &amp; Projects
        </Link>
        {" / "}
        <span className="text-zinc-900">{program.title}</span>
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">{program.title}</h1>
        <Badge variant="secondary">{program.status}</Badge>
      </div>
      <p className="mb-2 text-lg text-zinc-700">{program.subtitle}</p>
      <p className="mb-8 text-sm text-zinc-500">
        Prepared for {program.preparedFor} &middot; {program.version}
      </p>

      <nav className="mb-8 rounded-lg border bg-zinc-50 p-4 text-sm">
        <div className="mb-2 font-semibold text-zinc-900">Contents</div>
        <ol className="grid gap-1 sm:grid-cols-2">
          {program.sections.map((s, i) => (
            <li key={s.title}>
              <a href={`#section-${i + 1}`} className="text-zinc-600 hover:text-png-red">
                {s.title}
              </a>
            </li>
          ))}
          <li>
            <a href="#sources" className="text-zinc-600 hover:text-png-red">
              Sources
            </a>
          </li>
        </ol>
      </nav>

      <div className="space-y-8">
        {program.sections.map((s, i) => (
          <Card key={s.title} id={`section-${i + 1}`} className="scroll-mt-20">
            <CardHeader>
              <CardTitle>{s.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 leading-relaxed text-zinc-700">
              {s.blocks.map((b, j) => (
                <BlockView key={j} b={b} />
              ))}
            </CardContent>
          </Card>
        ))}

        <Card id="sources" className="scroll-mt-20">
          <CardHeader>
            <CardTitle>Sources</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1 pl-5 text-sm text-zinc-600">
              {program.sources.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
