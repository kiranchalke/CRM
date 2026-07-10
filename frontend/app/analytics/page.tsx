import { ModulePageTemplate } from "@/components/crm/ModulePageTemplate";

export default function AnalyticsPage() {
  return (
    <ModulePageTemplate
      title="Analytics Reports"
      columns={[
        { key: "report", label: "Report" },
        { key: "period", label: "Period" },
        { key: "value", label: "Value" },
      ]}
    />
  );
}

