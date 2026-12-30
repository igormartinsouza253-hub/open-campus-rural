import { AcademicSectionNav } from "@/components/academic-section-nav";

export default function AcademicLayout({ children }: { children: React.ReactNode }) {
  return (
    <section className="h-full min-h-0 pb-16 lg:pb-0">
      <AcademicSectionNav />
      {children}
    </section>
  );
}
