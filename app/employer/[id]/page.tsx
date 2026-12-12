import EmployerClient from "./client";
export default async function EmployerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EmployerClient id={id} />;
}
