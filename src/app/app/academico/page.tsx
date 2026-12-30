import type { Metadata } from "next";
import { AcademicOverviewPage } from "./overview-client";

export const metadata: Metadata = {
  title: "Acadêmico",
  description: "Visão geral do período, das turmas e do progresso acadêmico.",
};

export default function AcademicPage() {
  return <AcademicOverviewPage />;
}
