import { ModulePageTemplate } from "@/components/crm/ModulePageTemplate";

export default function AccountsPage() {
  return (
    <ModulePageTemplate
      title="Accounts"
      columns={[
        { key: "companyName", label: "Company Name" },
        { key: "industry", label: "Industry" },
        { key: "owner", label: "Owner" },
      ]}
    />
  );
}

