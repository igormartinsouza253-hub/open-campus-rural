import type { ScheduleMeeting } from "@/lib/academic-types";

const compactDays: Record<string, Pick<ScheduleMeeting, "day" | "dayLabel">> = {
  "2": { day: 1, dayLabel: "Segunda" },
  "3": { day: 2, dayLabel: "Terça" },
  "4": { day: 3, dayLabel: "Quarta" },
  "5": { day: 4, dayLabel: "Quinta" },
  "6": { day: 5, dayLabel: "Sexta" },
  "7": { day: 6, dayLabel: "Sábado" },
};

const shiftStarts: Record<string, number[]> = {
  M: [7, 8, 9, 10, 11],
  T: [12, 13, 14, 15, 16],
  N: [17, 18, 19, 20, 21],
};

export function parseScheduleCode(value?: string): ScheduleMeeting[] {
  if (!value) return [];
  const meetings: ScheduleMeeting[] = [];

  for (const match of value.matchAll(/([234567]+)([MTN])(\d+)/gi)) {
    const shift = match[2].toUpperCase();
    const starts = shiftStarts[shift];
    if (!starts) continue;
    const slots = [...match[3]].map(Number).filter((slot) => slot > 0 && slot <= starts.length);
    if (!slots.length) continue;
    const startHour = starts[Math.min(...slots) - 1];
    const endHour = starts[Math.max(...slots) - 1] + 1;

    for (const digit of match[1]) {
      const day = compactDays[digit];
      if (day) meetings.push({
        ...day,
        start: `${String(startHour).padStart(2, "0")}:00`,
        end: `${String(endHour).padStart(2, "0")}:00`,
      });
    }
  }

  const unique = meetings.filter((meeting, index) => meetings.findIndex((item) =>
    item.day === meeting.day && item.start === meeting.start && item.end === meeting.end,
  ) === index);
  const merged: ScheduleMeeting[] = [];
  unique.sort((a, b) => a.day - b.day || a.start.localeCompare(b.start)).forEach((meeting) => {
    const previous = merged.at(-1);
    if (previous && previous.day === meeting.day && previous.end >= meeting.start) {
      if (meeting.end > previous.end) previous.end = meeting.end;
    } else merged.push({ ...meeting });
  });
  return merged;
}

const detailedDays: Record<string, Pick<ScheduleMeeting, "day" | "dayLabel">> = {
  segunda: { day: 1, dayLabel: "Segunda" },
  terça: { day: 2, dayLabel: "Terça" },
  quarta: { day: 3, dayLabel: "Quarta" },
  quinta: { day: 4, dayLabel: "Quinta" },
  sexta: { day: 5, dayLabel: "Sexta" },
  sábado: { day: 6, dayLabel: "Sábado" },
};

export function parseLocatedScheduleDetail(value?: string): ScheduleMeeting[] {
  if (!value) return [];
  const meetings: ScheduleMeeting[] = [];
  const pattern = /(?=(?:^|\d{2}:\d{2})(?!\s+às\s+)\s*(.+?)\s+-\s+(Segunda|Terça|Quarta|Quinta|Sexta|Sábado)\s+Horários\s+(\d{2}:\d{2})\s+às\s+(\d{2}:\d{2}))/gi;
  for (const match of value.matchAll(pattern)) {
    const day = detailedDays[match[2].toLocaleLowerCase("pt-BR")];
    if (!day) continue;
    const rawLocation = match[1].replace(/^Local:\s*/i, "").replace(/\s+/g, " ").trim();
    meetings.push({
      ...day,
      start: match[3],
      end: match[4],
      location: rawLocation && !/a definir|n[aã]o informad/i.test(rawLocation) ? rawLocation : undefined,
    });
  }
  return meetings.filter((meeting, index) => meetings.findIndex((candidate) => (
    candidate.day === meeting.day
    && candidate.start === meeting.start
    && candidate.end === meeting.end
    && candidate.location === meeting.location
  )) === index);
}

export function scheduleCodeDescription(value?: string) {
  const meetings = parseScheduleCode(value);
  if (!value || !meetings.length) return value || "Horário não informado";
  const byTime = Map.groupBy(meetings, (meeting) => `${meeting.start}|${meeting.end}`);
  return [...byTime.entries()].map(([time, group]) => {
    const [start, end] = time.split("|");
    return `${group.map((meeting) => meeting.dayLabel).join(" e ")}, ${start}–${end}`;
  }).join(" · ");
}

export function mergeScheduleMeetings(meetings: ScheduleMeeting[]) {
  const bySlot = new Map<string, ScheduleMeeting>();
  for (const meeting of meetings) {
    const key = `${meeting.day}|${meeting.start}|${meeting.end}`;
    const previous = bySlot.get(key);
    bySlot.set(key, {
      ...previous,
      ...meeting,
      location: meeting.location || previous?.location,
    });
  }
  return [...bySlot.values()];
}

export function scheduleMeetingLocation(meetings: ScheduleMeeting[], target: ScheduleMeeting) {
  const exact = meetings.find((meeting) => meeting.day === target.day
    && meeting.start === target.start
    && meeting.end === target.end
    && Boolean(meeting.location));
  if (exact?.location) return exact.location;

  const locationsOnDay = [...new Set(meetings
    .filter((meeting) => meeting.day === target.day && Boolean(meeting.location))
    .map((meeting) => meeting.location!))];
  return locationsOnDay.length === 1 ? locationsOnDay[0] : undefined;
}

export type ScheduleLocationGroup = {
  location: string;
  meetings: ScheduleMeeting[];
};

function normalizedMeetingLocation(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLocaleUpperCase("pt-BR");
}

export function groupScheduleMeetingsByLocation(meetings: ScheduleMeeting[] = []): ScheduleLocationGroup[] {
  const groups = new Map<string, ScheduleLocationGroup>();
  for (const meeting of meetings) {
    if (!meeting.location?.trim()) continue;
    const key = normalizedMeetingLocation(meeting.location);
    const group = groups.get(key) || { location: meeting.location.trim(), meetings: [] };
    group.meetings.push(meeting);
    groups.set(key, group);
  }
  return [...groups.values()].map((group) => ({
    ...group,
    meetings: [...group.meetings].sort((first, second) => first.day - second.day || first.start.localeCompare(second.start)),
  }));
}

export function courseTitle(value: string) {
  const title = value.toLocaleLowerCase("pt-BR").replace(/(^|[\s/(-])(\p{L})/gu, (_, separator: string, letter: string) =>
    `${separator}${letter.toLocaleUpperCase("pt-BR")}`,
  ).replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii|Ix|Xi|Xii)\b/g, (roman) => roman.toUpperCase());
  return title.replace(/(^|[\s/(-])(Da|De|Do|Das|Dos|E|Em|Na|No|Nas|Nos|Ao|Aos|À|Às)(?=$|[\s/).,-])/gu, (match, separator: string, word: string, offset: number) =>
    offset === 0 ? match : `${separator}${word.toLocaleLowerCase("pt-BR")}`,
  );
}
