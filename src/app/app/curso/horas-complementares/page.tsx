import { ComplementaryHoursMonitor } from "@/components/complementary-hours-monitor";
import { PageHeading } from "@/components/page-heading";

export default function ComplementaryHoursPage() {
  return (
    <div>
      <PageHeading
        compactOnMobile
        eyebrow="Meu curso"
        title="Horas complementares"
        description="Registre suas atividades complementares e analise certificados em PDF."
      />
      <ComplementaryHoursMonitor />
    </div>
  );
}
