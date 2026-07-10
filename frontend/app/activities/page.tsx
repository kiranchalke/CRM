import { ModulePageTemplate } from "@/components/crm/ModulePageTemplate";

export default function ActivitiesPage() {
  return (
    <ModulePageTemplate
      title="Activities"
      columns={[
        { key: "type", label: "Type" },
        { key: "relatedEntity", label: "Related Entity" },
        { key: "owner", label: "Owner" },
        { key: "timestamp", label: "Date & Time" },
      ]}
    />
  );
}

