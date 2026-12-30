export function CourseRoomLoading() {
  return (
    <div className="animate-pulse pb-4" aria-label="Carregando ambiente da turma">
      <div className="mb-4 h-11 w-36 rounded-xl bg-muted/65" />
      <div className="h-72 rounded-[2rem] bg-muted/65 sm:h-80" />
      <div className="mt-5 h-14 rounded-2xl border bg-muted/45" />
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,.65fr)]">
        <div className="grid gap-4">
          <div className="h-36 rounded-3xl border bg-muted/50" />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="h-32 rounded-3xl border bg-muted/45" />
            <div className="h-32 rounded-3xl border bg-muted/45" />
          </div>
        </div>
        <div className="h-64 rounded-3xl border bg-muted/45" />
      </div>
    </div>
  );
}
