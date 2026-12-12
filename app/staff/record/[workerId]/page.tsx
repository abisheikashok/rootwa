import RecordClient from "./client";
export default async function RecordPage({ params }: { params: Promise<{ workerId: string }> }) {
  const { workerId } = await params;
  return <RecordClient workerId={workerId} />;
}
