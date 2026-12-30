export type UniversitySearchKind =
  | "course"
  | "offering"
  | "professor"
  | "curriculum"
  | "event"
  | "notice"
  | "note"
  | "service"
  | "web";

export type UniversitySearchResult = {
  id: string;
  kind: UniversitySearchKind;
  title: string;
  summary: string;
  source: string;
  href: string;
  external?: boolean;
  score: number;
};

export type UniversitySearchResponse = {
  query: string;
  interpretation: string;
  answer: string;
  answerSource?: string;
  answered: boolean;
  feedbackRecorded?: boolean;
  searchedPublicWeb: boolean;
  results: UniversitySearchResult[];
  groups: {
    academic: number;
    services: number;
    web: number;
  };
};
