import { ModulePageTemplate } from "@/components/crm/ModulePageTemplate";

export default function ContactsPage() {
  return (
    <ModulePageTemplate
      title="Contacts"
      columns={[
        { key: "name", label: "Name" },
        { key: "email", label: "Email" },
        { key: "phone", label: "Phone" },
        { key: "jobTitle", label: "Job Title" },
      ]}
    />
  );
}

