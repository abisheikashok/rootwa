import WorkerClient from "./client";

export default async function WorkerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkerClient id={id} />;
}
