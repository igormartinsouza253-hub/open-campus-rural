"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const sections = [
  {
    href: "/app/academico",
    label: "Visão geral",
    mobileLabel: "Resumo",
  },
  {
    href: "/app/academico/grade",
    label: "Grade",
    mobileLabel: "Grade",
  },
  {
    href: "/app/academico/turmas",
    label: "Turmas",
    mobileLabel: "Turmas",
  },
  {
    href: "/app/academico/progresso",
    label: "Meu curso",
    mobileLabel: "Meu curso",
  },
] as const;

export function AcademicSectionNav() {
  const pathname = usePathname();

  return (
    <>
      <div className="sticky top-16 z-30 -mx-5 mb-5 border-y bg-background/92 px-3 py-2 shadow-sm backdrop-blur-xl sm:-mx-8 sm:px-6 lg:hidden">
        <nav className="grid grid-cols-4 gap-1" aria-label="Seções da área acadêmica">
          {sections.map(({ href, mobileLabel }) => {
            const active = href === "/app/academico" ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 min-w-0 items-center justify-center rounded-xl px-2 py-2 text-[11px] font-semibold text-muted-foreground transition hover:bg-muted/70 hover:text-foreground",
                  active && "bg-primary/12 text-primary shadow-[inset_0_0_0_1px_hsl(var(--primary)/.16)] hover:bg-primary/15 hover:text-primary",
                )}
              >
                <span className="truncate">{mobileLabel}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}
