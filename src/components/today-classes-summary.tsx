"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, Clock3, MapPin, Navigation, UserRound } from "lucide-react";
import type { TimelineClass } from "@/lib/academic-insights";
import { courseRoomId } from "@/lib/course-room";
import { courseColor } from "@/lib/course-colors";
import { campusPlacePhoto, googleMapsCampusLocationUrl, googleMapsDirectionsUrl, resolveCampusPlace } from "@/lib/campus-locations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

function ClassDetails({ item }: { item: TimelineClass }) {
  const [slide, setSlide] = useState(0);
  const location = item.meeting.location || "Local ainda não informado";
  const place = resolveCampusPlace(location);
  const photo = campusPlacePhoto(place?.id);
  const mapUrl = place ? `https://www.openstreetmap.org/export/embed.html?bbox=${place.longitude - 0.003}%2C${place.latitude - 0.002}%2C${place.longitude + 0.003}%2C${place.latitude + 0.002}&layer=mapnik&marker=${place.latitude}%2C${place.longitude}` : "";
  const mapsUrl = place ? googleMapsDirectionsUrl(place) : googleMapsCampusLocationUrl(location);

  return (
    <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl p-0 sm:max-w-2xl">
      <div className="relative h-64 overflow-hidden rounded-t-3xl bg-muted sm:h-80">
        {slide === 0 ? mapUrl ? (
          <iframe title={`Mapa de ${place?.name || location}`} src={mapUrl} className="size-full border-0" loading="lazy" referrerPolicy="no-referrer" />
        ) : (
          <Image src="/campus/mapa-campus-seropedica-oficial-2025.png" alt="Mapa oficial do campus Seropédica" fill sizes="(max-width: 640px) 100vw, 640px" className="object-cover" />
        ) : photo ? (
          <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 640px) 100vw, 640px" className="object-cover" priority />
        ) : null}
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/75 to-transparent p-4 pt-16 text-white">
          <div><p className="text-xs font-medium uppercase tracking-wide text-white/70">{slide === 0 ? "Local no mapa" : "Ilustração conceitual do local"}</p><p className="mt-1 font-semibold">{slide === 0 ? place?.name || location : photo?.label}</p>{slide === 1 && photo && <p className="mt-0.5 text-[10px] text-white/70">{photo.credit}{photo.sourceUrl ? <> · <a href={photo.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">Fonte</a></> : null}</p>}</div>
          {photo && <div className="flex gap-1"><Button type="button" size="icon-sm" variant="secondary" aria-label="Imagem anterior" onClick={() => setSlide(slide === 0 ? 1 : 0)}><ChevronLeft /></Button><Button type="button" size="icon-sm" variant="secondary" aria-label="Próxima imagem" onClick={() => setSlide(slide === 0 ? 1 : 0)}><ChevronRight /></Button></div>}
        </div>
        {photo && <div className="absolute left-1/2 top-3 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/45 px-2 py-1 backdrop-blur"><span className={`size-1.5 rounded-full ${slide === 0 ? "bg-white" : "bg-white/40"}`} /><span className={`size-1.5 rounded-full ${slide === 1 ? "bg-white" : "bg-white/40"}`} /></div>}
      </div>
      <div className="grid gap-5 p-5 sm:p-6">
        <DialogHeader>
          <div className="flex flex-wrap gap-2"><Badge>{item.course.code}</Badge>{item.course.classCode && <Badge variant="outline">Turma {item.course.classCode}</Badge>}</div>
          <DialogTitle className="pr-8 text-xl leading-7 sm:text-2xl">{item.course.name}</DialogTitle>
          <DialogDescription>Informações da próxima aula.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2.5 text-sm">
          <div className="rounded-2xl bg-muted/55 p-3"><p className="flex items-center gap-2 text-xs text-muted-foreground"><Clock3 className="size-3.5" />Horário</p><p className="mt-1 font-semibold">{item.meeting.start}–{item.meeting.end}</p></div>
          <div className="rounded-2xl bg-muted/55 p-3"><p className="flex items-center gap-2 text-xs text-muted-foreground"><MapPin className="size-3.5" />Sala / local</p><p className="mt-1 line-clamp-2 font-semibold">{location}</p></div>
          <div className="col-span-2 rounded-2xl bg-muted/55 p-3"><p className="flex items-center gap-2 text-xs text-muted-foreground"><UserRound className="size-3.5" />Docente</p><p className="mt-1 font-semibold">{item.course.professor || "Docente ainda não informado"}</p></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button asChild><a href={mapsUrl} target="_blank" rel="noreferrer"><Navigation />Traçar rota</a></Button>
          <Button variant="outline" asChild><Link href={`/app/academico/turmas/${courseRoomId(item.course)}`}><BookOpen />Painel</Link></Button>
        </div>
      </div>
    </DialogContent>
  );
}

export function TodayClassesSummary({ classes, nextClassDay, isWeekend = false }: { classes: TimelineClass[]; nextClassDay?: string; isWeekend?: boolean }) {
  const showingNextDay = isWeekend;
  return (
    <section className="h-full rounded-[1.5rem] border bg-card/80 p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-primary">{showingNextDay ? "Fim de semana" : "Resumo do dia"}</p>
          <h2 className="mt-0.5 text-xl font-semibold">{showingNextDay ? "Próximo dia de aula" : "Suas aulas de hoje"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{showingNextDay ? nextClassDay || "Nenhum próximo dia com aula foi identificado na grade." : "Horários e locais de todas as aulas de hoje."}</p>
        </div>
        <Button variant="ghost" size="sm" className="hidden sm:inline-flex" asChild><Link href="/app/academico/grade">Ver grade<ArrowRight /></Link></Button>
      </div>
      {classes.length ? <div className="grid gap-2 sm:grid-cols-2">{classes.slice(0, 4).map((item) => {
        const accent = courseColor(item.course);
        return <Dialog key={`${item.course.code}-${item.meeting.day}-${item.meeting.start}`}>
          <DialogTrigger render={<button type="button" className={`group relative min-w-0 overflow-hidden rounded-2xl border p-3 text-left outline-none transition hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring ${accent.card}`} />}>
            <span className={`absolute inset-y-0 left-0 w-1 ${accent.bar}`} />
            <span className="flex items-start justify-between gap-3"><span className="min-w-0"><span className="text-xs font-semibold text-primary">{item.meeting.start}–{item.meeting.end}</span><span className="mt-1 block truncate font-semibold">{item.course.name}</span></span><Badge variant="outline" className={accent.badge}>{item.course.code}</Badge></span>
            <span className="mt-2 grid gap-1 text-xs text-muted-foreground"><span className="flex min-w-0 items-center gap-1.5"><MapPin className="size-3.5 shrink-0" /><span className="truncate">{item.meeting.location || "Local não informado"}</span></span><span className="flex min-w-0 items-center gap-1.5"><UserRound className="size-3.5 shrink-0" /><span className="truncate">{item.course.professor || "Docente não informado"}</span></span></span>
          </DialogTrigger>
          <ClassDetails item={item} />
        </Dialog>;
      })}</div> : <div className="rounded-2xl border border-dashed p-6 text-center"><Clock3 className="mx-auto size-6 text-muted-foreground" /><p className="mt-2 font-medium">{showingNextDay ? "Nenhuma próxima aula encontrada" : "Nenhuma aula hoje"}</p><p className="mt-1 text-sm text-muted-foreground">Confira a grade semanal para se preparar para os próximos dias.</p><Button variant="outline" size="sm" className="mt-4" asChild><Link href="/app/academico/grade">Abrir grade</Link></Button></div>}
    </section>
  );
}
