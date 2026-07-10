import { ModulePageTemplate } from "@/components/crm/ModulePageTemplate";

export default function TasksPage() {
  return (
    <ModulePageTemplate
      title="Tasks"
      columns={[
        { key: "title", label: "Title" },
        { key: "assignedUser", label: "Assigned User" },
        { key: "priority", label: "Priority" },
        { key: "status", label: "Status" },
      ]}
    />
  );
}

