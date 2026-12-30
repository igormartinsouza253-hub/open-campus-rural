export type CampusPlaceCategory = "Acadêmico" | "Serviços" | "Saúde" | "Convivência";

export type CampusCoordinates = {
  latitude: number;
  longitude: number;
};

export type CampusPlace = CampusCoordinates & {
  id: string;
  name: string;
  category: CampusPlaceCategory;
  description: string;
  aliases: string;
  address: string;
  coordinateSource:
    | "OpenStreetMap"
    | "Google Maps + mapa oficial UFRRJ"
    | "Site oficial UFRRJ + Google Maps";
  coordinateStatus: "Localizado no OSM" | "Validado por referências cruzadas";
};

export type CampusPlacePhoto = {
  src: string;
  alt: string;
  label: string;
  credit: string;
  sourceUrl?: string;
};

export const CAMPUS_ADDRESS = "BR-465, km 7 · Campus UFRRJ · Seropédica, RJ · CEP 23.897-000";

export const CAMPUS_OVERVIEW = {
  id: "campus-seropedica",
  name: "Campus Seropédica — UFRRJ",
  address: CAMPUS_ADDRESS,
  latitude: -22.7779121,
  longitude: -43.6853157,
} satisfies CampusCoordinates & { id: string; name: string; address: string };

export const CAMPUS_PLACES: CampusPlace[] = [
  {
    id: "pavilhao-central",
    name: "Pavilhão Central (P1)",
    category: "Acadêmico",
    description: "Prédio histórico e referência central do campus.",
    aliases: "p1 reitoria principal",
    address: "Rua UAD · Campus UFRRJ · Seropédica, RJ",
    latitude: -22.7648055,
    longitude: -43.6891144,
    coordinateSource: "OpenStreetMap",
    coordinateStatus: "Localizado no OSM",
  },
  {
    id: "ice",
    name: "ICE — Instituto de Ciências Exatas",
    category: "Acadêmico",
    description: "Salas, laboratórios e coordenações dos cursos do ICE.",
    aliases: "roberto alvahydo sistemas informação computação",
    address: CAMPUS_ADDRESS,
    latitude: -22.7654023,
    longitude: -43.6891076,
    coordinateSource: "Site oficial UFRRJ + Google Maps",
    coordinateStatus: "Validado por referências cruzadas",
  },
  {
    id: "pat",
    name: "Pavilhão de Aulas Teóricas (PAT)",
    category: "Acadêmico",
    description: "Conjunto de salas de aulas teóricas.",
    aliases: "pat salas",
    address: "Rua UAD · Campus UFRRJ · Seropédica, RJ",
    latitude: -22.7711897,
    longitude: -43.6847244,
    coordinateSource: "OpenStreetMap",
    coordinateStatus: "Localizado no OSM",
  },
  {
    id: "pap",
    name: "Pavilhão de Aulas Práticas (PAP)",
    category: "Acadêmico",
    description: "Laboratórios e salas destinados às atividades práticas.",
    aliases: "pap sistemas laboratório laboratorios",
    address: "Rua UIZ · Campus UFRRJ · Seropédica, RJ",
    latitude: -22.7728313,
    longitude: -43.6857598,
    coordinateSource: "OpenStreetMap",
    coordinateStatus: "Localizado no OSM",
  },
  {
    id: "pitagoras",
    name: "Pavilhão Pitágoras",
    category: "Acadêmico",
    description: "Salas de aula próximas ao ICE.",
    aliases: "pitagoras matemática",
    address: "Edifício Pitágoras · Campus UFRRJ · Seropédica, RJ",
    latitude: -22.7668899,
    longitude: -43.686128,
    coordinateSource: "Google Maps + mapa oficial UFRRJ",
    coordinateStatus: "Validado por referências cruzadas",
  },
  {
    id: "biblioteca-central",
    name: "Biblioteca Central",
    category: "Serviços",
    description: "Acervo, empréstimos, salas de estudo e atendimento.",
    aliases: "biblioteca pergamum livros",
    address: "Rua UAD · Campus UFRRJ · Seropédica, RJ",
    latitude: -22.7657786,
    longitude: -43.6884361,
    coordinateSource: "OpenStreetMap",
    coordinateStatus: "Localizado no OSM",
  },
  {
    id: "restaurante-universitario",
    name: "Restaurante Universitário",
    category: "Serviços",
    description: "Café da manhã, almoço e jantar para estudantes.",
    aliases: "ru bandejão alimentação",
    address: "Rua UO · Campus UFRRJ · Seropédica, RJ",
    latitude: -22.7683458,
    longitude: -43.6874536,
    coordinateSource: "OpenStreetMap",
    coordinateStatus: "Localizado no OSM",
  },
  {
    id: "divisao-saude",
    name: "Divisão de Saúde",
    category: "Saúde",
    description: "Atendimento de saúde no campus, conhecido como Postinho.",
    aliases: "postinho ambulatório médico",
    address: "Rua UO · Campus UFRRJ · Seropédica, RJ",
    latitude: -22.7670922,
    longitude: -43.6893245,
    coordinateSource: "OpenStreetMap",
    coordinateStatus: "Localizado no OSM",
  },
  {
    id: "sepsi",
    name: "SEPsi",
    category: "Saúde",
    description: "Serviço-escola de psicologia da UFRRJ.",
    aliases: "psicologia atendimento apoio",
    address: "BR-465, km 9 · Incra · Seropédica, RJ · CEP 23.890-000",
    latitude: -22.7743479,
    longitude: -43.6665464,
    coordinateSource: "Site oficial UFRRJ + Google Maps",
    coordinateStatus: "Validado por referências cruzadas",
  },
  {
    id: "instituto-tecnologia",
    name: "Instituto de Tecnologia (IT)",
    category: "Acadêmico",
    description: "Ensino, pesquisa e laboratórios da área tecnológica.",
    aliases: "it engenharia",
    address: "Rua UO · Campus UFRRJ · Seropédica, RJ",
    latitude: -22.7758657,
    longitude: -43.6867649,
    coordinateSource: "OpenStreetMap",
    coordinateStatus: "Localizado no OSM",
  },
  {
    id: "ichs",
    name: "ICHS",
    category: "Acadêmico",
    description: "Instituto de Ciências Humanas e Sociais.",
    aliases: "humanas sociais",
    address: "Parque do ICHS e IE · Campus UFRRJ · Seropédica, RJ",
    latitude: -22.7663626,
    longitude: -43.6834887,
    coordinateSource: "Google Maps + mapa oficial UFRRJ",
    coordinateStatus: "Validado por referências cruzadas",
  },
  {
    id: "icsa",
    name: "ICSA",
    category: "Acadêmico",
    description: "Instituto de Ciências Sociais Aplicadas.",
    aliases: "sociais aplicadas administração",
    address: "Complexo ICHS/IE/ICSA · Campus UFRRJ · Seropédica, RJ",
    latitude: -22.7668479,
    longitude: -43.6837173,
    coordinateSource: "Google Maps + mapa oficial UFRRJ",
    coordinateStatus: "Validado por referências cruzadas",
  },
  {
    id: "instituto-educacao",
    name: "Instituto de Educação (IE)",
    category: "Acadêmico",
    description: "Cursos e serviços do Instituto de Educação.",
    aliases: "educação",
    address: "Rua UIC · Campus UFRRJ · Seropédica, RJ",
    latitude: -22.7660812,
    longitude: -43.683021,
    coordinateSource: "OpenStreetMap",
    coordinateStatus: "Localizado no OSM",
  },
  {
    id: "jardim-botanico",
    name: "Jardim Botânico",
    category: "Convivência",
    description: "Área de visitação, pesquisa e convivência.",
    aliases: "jardim natureza",
    address: CAMPUS_ADDRESS,
    latitude: -22.7656368,
    longitude: -43.6930493,
    coordinateSource: "OpenStreetMap",
    coordinateStatus: "Localizado no OSM",
  },
  {
    id: "praca-alegria",
    name: "Praça da Alegria",
    category: "Convivência",
    description: "Espaço aberto de encontro e circulação estudantil.",
    aliases: "praça convivência",
    address: CAMPUS_ADDRESS,
    latitude: -22.7688393,
    longitude: -43.6877898,
    coordinateSource: "OpenStreetMap",
    coordinateStatus: "Localizado no OSM",
  },
  {
    id: "alojamentos",
    name: "Alojamentos estudantis",
    category: "Serviços",
    description: "Moradia estudantil no campus de Seropédica.",
    aliases: "residência f1 f2 f3 f4 f5 f6 m1",
    address: "Rua UO · Campus UFRRJ · Seropédica, RJ",
    latitude: -22.7696532,
    longitude: -43.6882932,
    coordinateSource: "OpenStreetMap",
    coordinateStatus: "Localizado no OSM",
  },
];

const CAMPUS_PLACE_PHOTOS: Partial<Record<CampusPlace["id"], CampusPlacePhoto>> = {
  "pavilhao-central": {
    src: "/campus/p1-ilustracao.svg",
    alt: "Ilustração conceitual do Pavilhão Central da UFRRJ; não é uma fotografia documental",
    label: "Pavilhão Central (P1)",
    credit: "Ilustração vetorial original do projeto",
  },
  pat: {
    src: "/campus/pat-ilustracao.svg",
    alt: "Ilustração conceitual do Pavilhão de Aulas Teóricas da UFRRJ; não é uma fotografia documental",
    label: "Pavilhão de Aulas Teóricas (PAT)",
    credit: "Ilustração vetorial original do projeto",
  },
  ice: {
    src: "/campus/ice-ilustracao.svg",
    alt: "Ilustração conceitual do Instituto de Ciências Exatas da UFRRJ; não é uma fotografia documental",
    label: "Instituto de Ciências Exatas (ICE)",
    credit: "Ilustração vetorial original do projeto",
  },
  pitagoras: {
    src: "/campus/pitagoras-ilustracao.svg",
    alt: "Ilustração conceitual do Pavilhão Pitágoras da UFRRJ; não é uma fotografia documental",
    label: "Pavilhão Pitágoras",
    credit: "Ilustração vetorial original do projeto",
  },
  "instituto-educacao": {
    src: "/campus/instituto-educacao-ilustracao.svg",
    alt: "Ilustração conceitual do complexo do Instituto de Educação e do ICHS; não é uma fotografia documental",
    label: "Instituto de Educação (IE)",
    credit: "Ilustração vetorial original do projeto",
  },
  ichs: {
    src: "/campus/instituto-educacao-ilustracao.svg",
    alt: "Ilustração conceitual do complexo do ICHS e do Instituto de Educação; não é uma fotografia documental",
    label: "Instituto de Ciências Humanas e Sociais (ICHS)",
    credit: "Ilustração vetorial original do projeto",
  },
};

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
  const match = CLASS_LOCATION_PATTERNS.find(({ pattern }) => pattern.test(location));
  return match ? CAMPUS_PLACES.find(({ id }) => id === match.id) : undefined;
}

const CAMPUS_PLACE_ACRONYMS: Partial<Record<CampusPlace["id"], string>> = {
  "pavilhao-central": "P1",
  pat: "PAT",
  pap: "PAP",
  pitagoras: "PITÁGORAS",
  ice: "ICE",
  "instituto-tecnologia": "IT",
  "instituto-educacao": "IE",
  ichs: "ICHS",
  icsa: "ICSA",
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

export function googleMapsSearchUrl(place: CampusCoordinates) {
  return `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`;
}

export function googleMapsDirectionsUrl(place: CampusCoordinates) {
  return `https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}&travelmode=walking`;
}

export function googleMapsCampusLocationUrl(location: string) {
  const place = resolveCampusPlace(location);
  return place
    ? googleMapsDirectionsUrl(place)
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${location}, UFRRJ, Seropédica`)}`;
}
