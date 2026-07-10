import { ModulePageTemplate } from "@/components/crm/ModulePageTemplate";

export default function ProposalsPage() {
  return (
    <ModulePageTemplate
      title="Proposals"
      columns={[
        { key: "proposalNumber", label: "Proposal Number" },
        { key: "customer", label: "Customer" },
        { key: "amount", label: "Amount" },
        { key: "status", label: "Status" },
      ]}
    />
  );
}

