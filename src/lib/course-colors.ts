import type { AcademicCourse } from "@/lib/academic-types";

export const COURSE_COLORS = [
  { card: "border-emerald-500/30 bg-emerald-500/[0.07]", hero: "border-emerald-500/30 bg-emerald-500/[0.09]", icon: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300", badge: "border-emerald-500/30 text-emerald-700 dark:text-emerald-300", bar: "bg-emerald-500", hover: "hover:border-emerald-500/40", hex: "#176b45" },
  { card: "border-sky-500/30 bg-sky-500/[0.07]", hero: "border-sky-500/30 bg-sky-500/[0.09]", icon: "bg-sky-500/15 text-sky-700 dark:text-sky-300", badge: "border-sky-500/30 text-sky-700 dark:text-sky-300", bar: "bg-sky-500", hover: "hover:border-sky-500/40", hex: "#19749a" },
  { card: "border-violet-500/30 bg-violet-500/[0.07]", hero: "border-violet-500/30 bg-violet-500/[0.09]", icon: "bg-violet-500/15 text-violet-700 dark:text-violet-300", badge: "border-violet-500/30 text-violet-700 dark:text-violet-300", bar: "bg-violet-500", hover: "hover:border-violet-500/40", hex: "#7054b5" },
  { card: "border-amber-500/30 bg-amber-500/[0.07]", hero: "border-amber-500/30 bg-amber-500/[0.09]", icon: "bg-amber-500/15 text-amber-700 dark:text-amber-300", badge: "border-amber-500/30 text-amber-700 dark:text-amber-300", bar: "bg-amber-500", hover: "hover:border-amber-500/40", hex: "#aa6c00" },
  { card: "border-rose-500/30 bg-rose-500/[0.07]", hero: "border-rose-500/30 bg-rose-500/[0.09]", icon: "bg-rose-500/15 text-rose-700 dark:text-rose-300", badge: "border-rose-500/30 text-rose-700 dark:text-rose-300", bar: "bg-rose-500", hover: "hover:border-rose-500/40", hex: "#a9435d" },
  { card: "border-teal-500/30 bg-teal-500/[0.07]", hero: "border-teal-500/30 bg-teal-500/[0.09]", icon: "bg-teal-500/15 text-teal-700 dark:text-teal-300", badge: "border-teal-500/30 text-teal-700 dark:text-teal-300", bar: "bg-teal-500", hover: "hover:border-teal-500/40", hex: "#19776f" },
  { card: "border-indigo-500/30 bg-indigo-500/[0.07]", hero: "border-indigo-500/30 bg-indigo-500/[0.09]", icon: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300", badge: "border-indigo-500/30 text-indigo-700 dark:text-indigo-300", bar: "bg-indigo-500", hover: "hover:border-indigo-500/40", hex: "#4f62ad" },
  { card: "border-orange-500/30 bg-orange-500/[0.07]", hero: "border-orange-500/30 bg-orange-500/[0.09]", icon: "bg-orange-500/15 text-orange-700 dark:text-orange-300", badge: "border-orange-500/30 text-orange-700 dark:text-orange-300", bar: "bg-orange-500", hover: "hover:border-orange-500/40", hex: "#b85b28" },
  { card: "border-cyan-500/30 bg-cyan-500/[0.07]", hero: "border-cyan-500/30 bg-cyan-500/[0.09]", icon: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300", badge: "border-cyan-500/30 text-cyan-700 dark:text-cyan-300", bar: "bg-cyan-500", hover: "hover:border-cyan-500/40", hex: "#237f91" },
  { card: "border-fuchsia-500/30 bg-fuchsia-500/[0.07]", hero: "border-fuchsia-500/30 bg-fuchsia-500/[0.09]", icon: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300", badge: "border-fuchsia-500/30 text-fuchsia-700 dark:text-fuchsia-300", bar: "bg-fuchsia-500", hover: "hover:border-fuchsia-500/40", hex: "#96509e" },
  { card: "border-lime-500/30 bg-lime-500/[0.07]", hero: "border-lime-500/30 bg-lime-500/[0.09]", icon: "bg-lime-500/15 text-lime-700 dark:text-lime-300", badge: "border-lime-500/30 text-lime-700 dark:text-lime-300", bar: "bg-lime-500", hover: "hover:border-lime-500/40", hex: "#5f7e26" },
  { card: "border-red-500/30 bg-red-500/[0.07]", hero: "border-red-500/30 bg-red-500/[0.09]", icon: "bg-red-500/15 text-red-700 dark:text-red-300", badge: "border-red-500/30 text-red-700 dark:text-red-300", bar: "bg-red-500", hover: "hover:border-red-500/40", hex: "#a83d35" },
] as const;

export function courseColorIndex(course: Pick<AcademicCourse, "period" | "code">) {
  const stableKey = `${course.period}|${course.code}`.toLocaleLowerCase("pt-BR");
  let hash = 2166136261;
  for (const character of stableKey) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % COURSE_COLORS.length;
}

export function courseColor(course: Pick<AcademicCourse, "period" | "code">) {
  return COURSE_COLORS[courseColorIndex(course)];
}
