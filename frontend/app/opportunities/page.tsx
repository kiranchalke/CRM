import { ModulePageTemplate } from "@/components/crm/ModulePageTemplate";

export default function OpportunitiesPage() {
  return (
    <ModulePageTemplate
      title="Opportunities"
      columns={[
        { key: "name", label: "Opportunity Name" },
        { key: "account", label: "Account" },
        { key: "amount", label: "Amount" },
        { key: "stage", label: "Stage" },
      ]}
    />
  );
}

