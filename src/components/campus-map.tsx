"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, LayerGroup, Marker } from "leaflet";
import { LocateFixed, Map, MapPinned, Navigation, ExternalLink } from "lucide-react";
import type { CampusCoordinates, CampusPlace } from "@/lib/campus-locations";
import { CAMPUS_CONFIG } from "@/lib/campus-config";
import { CAMPUS_OVERVIEW, campusDirectionsUrl, campusMapSearchUrl } from "@/lib/campus-locations";
import { Button } from "@/components/ui/button";

export type CampusMapPlace = CampusCoordinates & {
  id: string;
  name: string;
  address: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  })[character] || character);
}

export function CampusMap({ place, places }: { place: CampusMapPlace; places: CampusPlace[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const locationsLayerRef = useRef<LayerGroup | null>(null);
  const userMarkerRef = useRef<Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function createMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = await import("leaflet");
      if (cancelled || !containerRef.current) return;
      const map = L.map(containerRef.current, {
        center: [CAMPUS_CONFIG.center.latitude, CAMPUS_CONFIG.center.longitude],
        zoom: CAMPUS_CONFIG.initialZoom,
        zoomControl: true,
        attributionControl: true,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      }).addTo(map);
      mapRef.current = map;
      locationsLayerRef.current = L.layerGroup().addTo(map);
      setReady(true);
    }
    void createMap();
    return () => {
      cancelled = true;
      setReady(false);
      mapRef.current?.remove();
      mapRef.current = null;
      locationsLayerRef.current = null;
      userMarkerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready || !mapRef.current || !locationsLayerRef.current) return;
    let cancelled = false;
    async function updateMap() {
      const L = await import("leaflet");
      if (cancelled || !mapRef.current || !locationsLayerRef.current) return;
      locationsLayerRef.current.clearLayers();
      for (const location of places) {
        const selected = location.id === place.id;
        const marker = L.marker([location.latitude, location.longitude], {
          title: location.name,
          icon: L.divIcon({
            className: "campus-map-marker-shell",
            html: `<span class="campus-map-marker${selected ? " campus-map-marker-selected" : ""}"><span></span></span>`,
            iconSize: selected ? [34, 34] : [26, 26],
            iconAnchor: selected ? [17, 17] : [13, 13],
          }),
        });
        marker.bindPopup(`<div class="campus-map-popup"><strong>${escapeHtml(location.name)}</strong><span>${escapeHtml(location.category)}</span><a href="${campusDirectionsUrl(location)}" target="_blank" rel="noreferrer">Traçar rota no OpenStreetMap</a></div>`);
        marker.addTo(locationsLayerRef.current);
        if (selected) marker.openPopup();
      }
      mapRef.current.flyTo([place.latitude, place.longitude], place.id === CAMPUS_OVERVIEW.id ? CAMPUS_CONFIG.initialZoom : Math.max(CAMPUS_CONFIG.initialZoom, 17), { animate: true, duration: 0.65 });
      window.setTimeout(() => mapRef.current?.invalidateSize(), 80);
    }
    void updateMap();
    return () => { cancelled = true; };
  }, [place, places, ready]);

  async function locateUser() {
    if (!navigator.geolocation || !mapRef.current) {
      setLocationError("A localização não está disponível neste aparelho.");
      return;
    }
    setLocating(true);
    setLocationError("");
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const L = await import("leaflet");
      if (!mapRef.current) return;
      userMarkerRef.current?.remove();
      userMarkerRef.current = L.marker([coords.latitude, coords.longitude], {
        title: "Sua localização",
        icon: L.divIcon({ className: "campus-map-marker-shell", html: '<span class="campus-map-user-marker"><span></span></span>', iconSize: [32, 32], iconAnchor: [16, 16] }),
      }).bindPopup("Sua localização aproximada").addTo(mapRef.current).openPopup();
      mapRef.current.flyTo([coords.latitude, coords.longitude], 18, { animate: true });
      setLocating(false);
    }, () => {
      setLocationError("Não foi possível acessar sua localização. Verifique a permissão do navegador.");
      setLocating(false);
    }, { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 });
  }

  return (
    <>
      <div className="relative min-h-[26rem] overflow-hidden bg-muted sm:min-h-[34rem]">
        <div ref={containerRef} className="absolute inset-0 z-0 size-full" aria-label={`Mapa de ${CAMPUS_CONFIG.campusName}: ${place.name}`} />
        {!ready && <div className="absolute inset-0 z-10 grid place-items-center bg-muted text-sm text-muted-foreground">Carregando mapa do campus…</div>}
        <div className="pointer-events-none absolute left-3 top-3 z-[400]">
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-background/90 px-3 py-1.5 text-xs font-semibold shadow-sm backdrop-blur">
            <MapPinned className="size-3.5 text-primary" />OpenStreetMap · sem chave de API
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="font-semibold">{place.name}</p>
          <p className="mt-1 text-sm leading-5 text-muted-foreground">{place.address}</p>
          <p className="mt-1 font-mono text-[11px] text-muted-foreground">{place.latitude.toFixed(7)}, {place.longitude.toFixed(7)}</p>
          {locationError && <p className="mt-1 text-xs text-destructive">{locationError}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => mapRef.current?.flyTo([CAMPUS_CONFIG.center.latitude, CAMPUS_CONFIG.center.longitude], CAMPUS_CONFIG.initialZoom, { animate: true })}><Map />Ver campus</Button>
          <Button type="button" size="sm" variant="outline" disabled={locating} onClick={() => void locateUser()}><LocateFixed />{locating ? "Localizando…" : "Minha localização"}</Button>
          <Button asChild size="sm" variant="outline"><a href={campusMapSearchUrl(place)} target="_blank" rel="noreferrer"><Map />Abrir mapa<ExternalLink /></a></Button>
          <Button asChild size="sm"><a href={campusDirectionsUrl(place)} target="_blank" rel="noreferrer"><Navigation />Como chegar</a></Button>
        </div>
      </div>
    </>
  );
}
