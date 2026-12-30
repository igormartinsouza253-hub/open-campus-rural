import { CAMPUS_CONFIG } from "./campus-config.ts";

export type CampusCoordinates = { latitude: number; longitude: number };
export type CampusPlaceCategory = "Acadêmico" | "Serviços" | "Saúde" | "Convivência" | "Outro";
export type CampusPlace = CampusCoordinates & {
  id: string;
  name: string;
  category: string;
  description: string;
  aliases: string;
  address: string;
};
export type CampusPlacePhoto = { src: string; alt: string; label: string; credit: string };

export const CAMPUS_ADDRESS = CAMPUS_CONFIG.campusName;
export const CAMPUS_OVERVIEW = {
  id: "campus-overview",
  name: CAMPUS_CONFIG.campusName,
  address: CAMPUS_CONFIG.institutionName,
  category: "Outro",
  description: CAMPUS_CONFIG.campusName,
  aliases: CAMPUS_CONFIG.campusName,
  latitude: CAMPUS_CONFIG.center.latitude,
  longitude: CAMPUS_CONFIG.center.longitude,
} satisfies CampusPlace;

export const CAMPUS_PLACES: CampusPlace[] = CAMPUS_CONFIG.places.map((place) => ({
  id: place.id,
  name: place.name,
  category: place.category,
  description: place.description || "",
  aliases: place.aliases || "",
  address: place.address || CAMPUS_CONFIG.campusName,
  latitude: place.latitude,
  longitude: place.longitude,
}));

const CAMPUS_PLACE_PHOTOS: Partial<Record<string, CampusPlacePhoto>> = Object.fromEntries(
  CAMPUS_CONFIG.places
    .filter((place) => place.illustration)
    .map((place) => [place.id, {
      src: place.illustration!.src,
      alt: place.illustration!.alt,
      label: place.illustration!.label,
      credit: "Ilustração vetorial original do projeto",
    }]),
);

export function campusPlacePhoto(placeId?: string) {
  return placeId ? CAMPUS_PLACE_PHOTOS[placeId] : undefined;
}

const CLASS_LOCATION_PATTERNS = [
  { id: "pitagoras", pattern: /pit[aá]goras/i },
  { id: "pap", pattern: /pavilh[aã]o de aulas pr[aá]ticas|\bpap\b|sistemas lab/i },
  { id: "pat", pattern: /pavilh[aã]o de aulas te[oó]ricas|\bpat\b/i },
  { id: "instituto-educacao", pattern: /instituto de educa[cç][aã]o|\bie(?:\s|-|sala)/i },
  { id: "ichs", pattern: /\bichs\b/i },
  { id: "icsa", pattern: /\bicsa\b/i },
  { id: "ice", pattern: /instituto de ci[eê]ncias exatas|\bice\b/i },
  { id: "instituto-tecnologia", pattern: /instituto de tecnologia|\bit(?:\s|-|sala)/i },
] as const;

export function resolveCampusPlace(location: string) {
  const normalized = location.trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return undefined;
  const exact = CAMPUS_PLACES.find((place) =>
    [place.name, place.id, place.aliases].some((value) => value.toLocaleLowerCase("pt-BR").includes(normalized) || normalized.includes(value.toLocaleLowerCase("pt-BR"))),
  );
  if (exact) return exact;
  const match = CLASS_LOCATION_PATTERNS.find(({ pattern }) => pattern.test(location));
  return match ? CAMPUS_PLACES.find(({ id }) => id === match.id) : undefined;
}

const CAMPUS_PLACE_ACRONYMS: Record<string, string> = {
  "pavilhao-central": "P1", pat: "PAT", pap: "PAP", pitagoras: "PITÁGORAS",
  ice: "ICE", "instituto-tecnologia": "IT", "instituto-educacao": "IE", ichs: "ICHS", icsa: "ICSA",
};

export function compactCampusClassroomLabel(location?: string) {
  const value = location?.replace(/\s+/g, " ").trim();
  if (!value) return "Não informado";
  const place = resolveCampusPlace(value);
  const acronym = place ? CAMPUS_PLACE_ACRONYMS[place.id] : undefined;
  const explicitRoom = value.match(/\b(?:sala|laborat[oó]rio|lab\.?|audit[oó]rio)\s*[:#-]?\s*([a-z0-9][a-z0-9./-]*)\b/i)?.[1];
  const trailingRoom = value.match(/(?:[-–—]\s*|\s)(\d{1,4}[a-z]?(?:\s*[/.-]\s*\d{1,4}[a-z]?)?)\s*$/i)?.[1];
  const room = (explicitRoom || trailingRoom)?.replace(/\s+/g, "").toLocaleUpperCase("pt-BR");
  if (acronym && room) return `${acronym} · ${room}`;
  if (acronym) return acronym;
  return room ? `Sala ${room}` : value;
}

export function campusMapSearchUrl(place: CampusCoordinates) {
  return `https://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=18/${place.latitude}/${place.longitude}`;
}

export function campusDirectionsUrl(place: CampusCoordinates) {
  return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=${CAMPUS_CONFIG.center.latitude}%2C${CAMPUS_CONFIG.center.longitude}%3B${place.latitude}%2C${place.longitude}`;
}

export function campusLocationUrl(location: string) {
  const place = resolveCampusPlace(location);
  return place ? campusDirectionsUrl(place) : campusMapSearchUrl(CAMPUS_OVERVIEW);
}
