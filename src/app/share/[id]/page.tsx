import type { Metadata } from "next";
import { SharedReportView } from "@/components/shared-report-view";

export const metadata: Metadata = {
  title: "Shared Interview Report",
  description: "Public interview probability and resume fit report.",
};

export default async function SharePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <SharedReportView reportId={id} />;
}
