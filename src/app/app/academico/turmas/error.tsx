"use client";

import { AcademicLoadError } from "@/components/academic-load-error";

export default function CoursesError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <AcademicLoadError message={error.message} retry={reset} />;
}
