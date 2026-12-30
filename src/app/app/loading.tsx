import { LoadingGrid } from "@/components/loading-grid";

export default function AppLoading() {
  return (
    <div aria-label="Carregando página" aria-busy="true">
      <div className="mb-6 h-8 w-48 animate-pulse rounded-xl bg-muted" />
      <LoadingGrid />
    </div>
  );
}
