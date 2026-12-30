import { cn } from "@/lib/utils";

export function PageHeading({ eyebrow, title, description, action, compactOnMobile = false }: { eyebrow?: string; title: string; description?: string; action?: React.ReactNode; compactOnMobile?: boolean }) {
  return <header className={cn("flex flex-col gap-5 sm:mb-8 sm:flex-row sm:items-end sm:justify-between", compactOnMobile ? "mb-5" : "mb-8")}><div>{eyebrow && <p className="mb-2 text-sm font-medium text-primary">{eyebrow}</p>}<h1 className={cn("font-semibold tracking-[-0.035em] sm:text-4xl", compactOnMobile ? "text-2xl" : "text-3xl")}>{title}</h1>{description && <p className={cn("mt-2 max-w-2xl text-muted-foreground", compactOnMobile ? "text-sm leading-6 sm:text-base sm:leading-7" : "leading-7")}>{description}</p>}</div>{action}</header>;
}
