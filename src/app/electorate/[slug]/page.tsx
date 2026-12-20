import { notFound } from "next/navigation";
import {
  getElectorateBySlug,
  getProvinceById,
  getLLGsForElectorate,
} from "@/lib/data-loader";
import { ElectorateDetail } from "@/components/electorate/electorate-detail";
import { SavedSessionsList } from "@/components/electorate/saved-sessions-list";
import { getAccess } from "@/lib/auth";
import { listRuns } from "@/lib/sim-store";

// Saved sessions are per user, so render on each request.
export const dynamic = "force-dynamic";

export default async function ElectoratePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const electorate = getElectorateBySlug(slug);

  if (!electorate) {
    notFound();
  }

  const province = getProvinceById(electorate.provinceId);
  const llgData = await getLLGsForElectorate(slug);
  const { tier, user } = await getAccess();
  const runs = tier === "full" && user ? listRuns(user.id, slug) : [];

  return (
    <>
      <ElectorateDetail
        electorate={electorate}
        province={province ?? null}
        llgData={llgData ?? null}
      />
      {electorate.seatType === "open" && <SavedSessionsList slug={slug} runs={runs} />}
    </>
  );
}
