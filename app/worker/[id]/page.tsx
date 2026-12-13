import WorkerClient from "./client";

const TABS = ["payslip", "checkin", "feed"] as const;
type Tab = (typeof TABS)[number];

export default async function WorkerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;

  const initialTab: Tab = TABS.includes(tab as Tab)
    ? (tab as Tab)
    : "payslip";

  return <WorkerClient id={id} initialTab={initialTab} />;
}
