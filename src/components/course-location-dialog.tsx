"use client";

import Image from "next/image";
import { useState } from "react";
import { ChevronLeft, ChevronRight, MapPin, Navigation } from "lucide-react";
import { campusPlacePhoto, compactCampusClassroomLabel, googleMapsCampusLocationUrl, googleMapsDirectionsUrl, resolveCampusPlace } from "@/lib/campus-locations";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { ScheduleMeeting } from "@/lib/academic-types";
import { groupScheduleMeetingsByLocation } from "@/lib/schedule";

export function CourseLocationDialog({ location, meetings = [] }: { location?: string; meetings?: ScheduleMeeting[] }) {
  const [slide, setSlide] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const locationGroups = groupScheduleMeetingsByLocation(meetings);
  const selectedGroup = locationGroups[selectedIndex] || locationGroups[0];
  const selectedLocation = selectedGroup?.location || location;
  const locationLabel = selectedLocation || "Não informado";
  const place = selectedLocation ? resolveCampusPlace(selectedLocation) : undefined;
  const photo = campusPlacePhoto(place?.id);
  const mapsUrl = place ? googleMapsDirectionsUrl(place) : googleMapsCampusLocationUrl(locationLabel);
  const mapUrl = place
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${place.longitude - 0.003}%2C${place.latitude - 0.002}%2C${place.longitude + 0.003}%2C${place.latitude + 0.002}&layer=mapnik&marker=${place.latitude}%2C${place.longitude}`
    : "";
  const dayLabels = (group: typeof selectedGroup) => [...new Set(group?.meetings.map((meeting) => meeting.dayLabel) || [])].join(", ");

  return <Dialog onOpenChange={() => { setSlide(0); setSelectedIndex(0); }}>
    <DialogTrigger render={<button type="button" className="group min-w-0 rounded-xl border bg-background/45 p-2.5 text-left backdrop-blur-sm transition hover:border-primary/40 hover:bg-background/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:rounded-2xl sm:p-3" aria-label="Ver os locais das aulas no mapa" />}>
      <span className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground sm:text-xs"><span>{locationGroups.length > 1 ? "Locais por dia" : "Local das aulas"}</span><MapPin className="size-3 text-primary sm:size-3.5" /></span>
      <span className="mt-1 grid gap-0.5 text-xs font-semibold sm:text-sm">{locationGroups.length === 1 ? <><span className="truncate">{compactCampusClassroomLabel(locationGroups[0].location)}</span><span className="truncate text-[10px] font-medium text-muted-foreground sm:text-xs">{dayLabels(locationGroups[0])}</span></> : locationGroups.length > 1 ? locationGroups.slice(0, 3).map((group) => <span key={group.location} className="flex min-w-0 items-center gap-1"><span className="shrink-0 text-primary">{dayLabels(group)}:</span><span className="truncate">{compactCampusClassroomLabel(group.location)}</span></span>) : <span>Não informado</span>}</span>
      <span className="sr-only"><ChevronRight /></span>
    </DialogTrigger>
    <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl p-0 sm:max-w-2xl">
      <div className="relative h-64 overflow-hidden rounded-t-3xl bg-muted sm:h-80">
        {slide === 0 ? mapUrl ? (
          <iframe key={locationLabel} title={`Mapa de ${place?.name || locationLabel}`} src={mapUrl} className="size-full border-0" loading="lazy" referrerPolicy="no-referrer" />
        ) : (
          <Image src="/campus/mapa-campus-seropedica-oficial-2025.png" alt="Mapa oficial do campus Seropédica" fill sizes="(max-width: 640px) 100vw, 640px" className="object-cover" />
        ) : photo ? (
          <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 640px) 100vw, 640px" className="object-cover" />
        ) : null}
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/80 to-transparent p-4 pt-16 text-white">
          <div><p className="text-xs font-medium uppercase tracking-wide text-white/70">{slide === 0 ? "Local no mapa" : "Ilustração conceitual do local"}</p><p className="mt-1 font-semibold">{slide === 0 ? place?.name || locationLabel : photo?.label}</p>{slide === 1 && photo && <p className="mt-0.5 text-[10px] text-white/70">{photo.credit}{photo.sourceUrl ? <> · <a href={photo.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">Fonte</a></> : null}</p>}</div>
          {photo && <div className="flex gap-1"><Button type="button" size="icon-sm" variant="secondary" aria-label="Imagem anterior" onClick={() => setSlide(slide === 0 ? 1 : 0)}><ChevronLeft /></Button><Button type="button" size="icon-sm" variant="secondary" aria-label="Próxima imagem" onClick={() => setSlide(slide === 0 ? 1 : 0)}><ChevronRight /></Button></div>}
        </div>
        {photo && <div className="absolute left-1/2 top-3 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/45 px-2 py-1 backdrop-blur"><span className={`size-1.5 rounded-full ${slide === 0 ? "bg-white" : "bg-white/40"}`} /><span className={`size-1.5 rounded-full ${slide === 1 ? "bg-white" : "bg-white/40"}`} /></div>}
      </div>
      <div className="grid gap-5 p-5 sm:p-6">
        <DialogHeader>
          <DialogTitle className="pr-8 text-xl">Local das aulas</DialogTitle>
          <DialogDescription>{selectedLocation ? `Local cadastrado: ${selectedLocation}` : "Nenhuma sala específica foi informada para esta turma."}</DialogDescription>
        </DialogHeader>
        {locationGroups.length > 1 && <div className="grid gap-2 sm:grid-cols-2">{locationGroups.map((group, index) => <button key={group.location} type="button" onClick={() => { setSelectedIndex(index); setSlide(0); }} className={`rounded-2xl border p-3 text-left transition ${index === selectedIndex ? "border-primary bg-primary/[.07]" : "hover:border-primary/35"}`}><span className="block text-xs font-semibold text-primary">{dayLabels(group)}</span><span className="mt-1 block text-sm font-medium">{compactCampusClassroomLabel(group.location)}</span><span className="mt-1 block text-xs text-muted-foreground">{group.location}</span></button>)}</div>}
        {place && <div className="rounded-2xl bg-muted/55 p-4"><p className="font-semibold">{place.name}</p><p className="mt-1 text-sm text-muted-foreground">{place.address}</p><p className="mt-2 text-xs leading-5 text-muted-foreground">{place.description}</p></div>}
        {place && !photo && <p className="text-xs leading-5 text-muted-foreground">Ainda não encontramos uma fotografia institucional que identifique este prédio com segurança. Por isso, o app mostra somente a localização exata no mapa.</p>}
        {selectedLocation && <Button asChild><a href={mapsUrl} target="_blank" rel="noreferrer"><Navigation />Traçar rota no Google Maps</a></Button>}
      </div>
    </DialogContent>
  </Dialog>;
}
