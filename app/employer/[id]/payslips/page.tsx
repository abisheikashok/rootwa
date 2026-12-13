import PayslipUpload from "@/components/PayslipUpload";

export default async function EmployerPayslipsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PayslipUpload employerId={id} />;
}
