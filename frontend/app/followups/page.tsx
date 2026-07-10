import { ModulePageTemplate } from "@/components/crm/ModulePageTemplate";

export default function FollowupsPage() {
  return (
    <ModulePageTemplate
      title="Follow-ups"
      columns={[
        { key: "title", label: "Title" },
        { key: "related", label: "Related Record" },
        { key: "date", label: "Date" },
        { key: "status", label: "Status" },
      ]}
    />
  );
}

