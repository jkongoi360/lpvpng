import { notFound } from "next/navigation";
import { getElectorateBySlug, getLLGsForElectorate, getElectorates } from "@/lib/data-loader";
import { WardSimulationPage } from "@/components/simulation/ward-simulation-page";
import { loadTribalGroups } from "@/lib/tribal-groups";

export function generateStaticParams() {
  return getElectorates().map((seat) => ({ slug: seat.slug }));
}

export default async function SimulateWardsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ candidates?: string; run?: string }>;
}) {
  const { slug } = await params;
  const { candidates, run } = await searchParams;
  const runId = Number(run);
  const initialRunId = Number.isInteger(runId) && runId > 0 ? runId : null;
  const electorate = getElectorateBySlug(slug);

  if (!electorate) {
    notFound();
  }

  const llgData = await getLLGsForElectorate(slug);
  if (!llgData) {
    notFound();
  }

  const candidateCount = Math.max(2, Math.min(50, Number(candidates) || 4));
  const tribalGroups = await loadTribalGroups(
    slug,
    llgData.llgs.flatMap((l) => l.wards.map((w) => w.id))
  );

  return (
    <WardSimulationPage
      key={`${candidateCount}-${initialRunId ?? ""}`}
      initialRunId={initialRunId}
      electorate={electorate}
      llgData={llgData}
      candidateCount={candidateCount}
      tribalGroups={tribalGroups}
    />
  );
}
