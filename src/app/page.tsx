import Link from "next/link";
import { CalendarDays, GraduationCap, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

const highlights = [
  { icon: CalendarDays, title: "Calendário acadêmico", text: "Calendário anual, avaliações e prazos em uma única visão." },
  { icon: GraduationCap, title: "Curso completo", text: "Turmas, integralização, carga horária e estrutura curricular." },
  { icon: ShieldCheck, title: "Acesso protegido", text: "Até três aparelhos, alerta de novo acesso e credenciais cifradas." },
];

export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-7xl flex-col px-5 py-5 sm:px-8 lg:px-12">
      <header className="flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3 font-semibold tracking-tight">
          <span className="grid size-10 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <GraduationCap className="size-5" />
          </span>
          Campus Rural
        </Link>
        <Button variant="outline" asChild><Link href="/entrar">Entrar</Link></Button>
      </header>

      <section className="grid flex-1 items-center gap-12 py-20 lg:grid-cols-[1.1fr_.9fr] lg:py-28">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-card/70 px-3 py-1.5 text-sm text-muted-foreground shadow-sm">
            <Sparkles className="size-4 text-primary" /> Organizador acadêmico para qualquer universidade
          </div>
          <h1 className="max-w-3xl text-5xl font-semibold tracking-[-0.055em] sm:text-6xl lg:text-7xl">
            Sua vida acadêmica, organizada em um só lugar.
          </h1>
          <p className="mt-7 max-w-2xl text-lg leading-8 text-muted-foreground sm:text-xl">
            Um painel rápido, responsivo e instalável para acompanhar disciplinas, horários, calendário e cadernos de aula.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button size="lg" asChild><Link href="/app">Começar agora</Link></Button>
            <Button size="lg" variant="outline" asChild><Link href="#recursos">Ver recursos</Link></Button>
            <Button size="lg" variant="ghost" asChild><Link href="/publico">Área pública</Link></Button>
          </div>
        </div>

        <div id="recursos" className="grid gap-4">
          {highlights.map(({ icon: Icon, title, text }, index) => (
            <article key={title} className={`rounded-3xl border bg-card/80 p-6 shadow-sm backdrop-blur ${index === 1 ? "lg:translate-x-7" : ""}`}>
              <div className="mb-5 grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary"><Icon className="size-5" /></div>
              <h2 className="text-lg font-semibold">{title}</h2>
              <p className="mt-2 leading-7 text-muted-foreground">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="pb-3 text-sm text-muted-foreground">Projeto open-source e não oficial, sem vínculo com universidades ou sistemas acadêmicos. Seus dados permanecem sob seu controle.</footer>
    </main>
  );
}
