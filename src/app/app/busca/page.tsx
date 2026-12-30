import { GlobalUniversitySearch } from "@/components/global-university-search";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <GlobalUniversitySearch initialQuery={q || ""} />;
}
