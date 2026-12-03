import { PageHeader } from "@/components/employer/PageHeader";
import { EmptyState } from "@/components/employer/ui/DataStates";

export default function BillingPage() {
  return (
    <>
      <PageHeader title="Billing" subtitle="Subscription and invoices" />
      <EmptyState
        title="Billing integration not connected"
        description="Plan management and payment methods will appear here when billing is wired to your app store or payment provider."
      />
    </>
  );
}