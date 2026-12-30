"use client";

import { AcademicLoadError } from "@/components/academic-load-error";

export default function CourseRoomError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <AcademicLoadError
      message={error.message}
      retry={reset}
      backHref="/app/academico/turmas"
      backLabel="Minhas turmas"
    />
  );
}
