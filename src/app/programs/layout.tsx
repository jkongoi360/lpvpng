import { requireFullAccess } from "@/lib/auth";

// Confidential campaign material: authorised accounts only.
export default async function ProgramsLayout({ children }: { children: React.ReactNode }) {
  await requireFullAccess();
  return <>{children}</>;
}
