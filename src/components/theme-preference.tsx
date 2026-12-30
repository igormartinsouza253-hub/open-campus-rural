"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

const themes = [
  { value: "system", label: "Sistema", description: "Segue o aparelho", icon: Monitor },
  { value: "light", label: "Claro", description: "Fundo claro", icon: Sun },
  { value: "dark", label: "Escuro", description: "Fundo escuro", icon: Moon },
] as const;

export function ThemePreference() {
  const { theme, setTheme } = useTheme();

  return <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Tema do aplicativo">
    {themes.map(({ value, label, description, icon: Icon }) => {
      const selected = theme === value;
      return <button
        key={value}
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={() => setTheme(value)}
        className={cn(
          "flex min-h-20 items-center gap-3 rounded-2xl border bg-background/40 p-4 text-left outline-none transition hover:border-primary/30 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          selected && "border-primary/40 bg-primary/[0.08] text-primary ring-1 ring-primary/20",
        )}
      >
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground", selected && "bg-primary text-primary-foreground")}>
          <Icon className="size-5" />
        </span>
        <span>
          <span className="block font-semibold">{label}</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>
        </span>
      </button>;
    })}
  </div>;
}
