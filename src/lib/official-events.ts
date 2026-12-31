export type OfficialDateEvent = { startDate: string; endDate: string; title: string };

function brDateValue(value: string) {
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return Number.NaN;
  return Date.UTC(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
}

export function upcomingOfficialEvents<T extends OfficialDateEvent>(events: T[], today = new Date()): T[] {
  const todayValue = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return events
    .filter((event) => {
      const end = brDateValue(event.endDate);
      const start = brDateValue(event.startDate);
      return (Number.isFinite(end) ? end : start) >= todayValue;
    })
    .sort((a, b) => brDateValue(a.startDate) - brDateValue(b.startDate)
      || brDateValue(a.endDate) - brDateValue(b.endDate));
}
