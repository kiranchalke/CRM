import { ModulePageTemplate } from "@/components/crm/ModulePageTemplate";

export default function SettingsPage() {
  return (
    <ModulePageTemplate
      title="Settings"
      columns={[
        { key: "section", label: "Section" },
        { key: "updatedBy", label: "Updated By" },
        { key: "updatedAt", label: "Updated At" },
      ]}
    />
  );
}

