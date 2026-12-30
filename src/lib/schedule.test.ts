import assert from "node:assert/strict";
import test from "node:test";
import { groupScheduleMeetingsByLocation, parseLocatedScheduleDetail } from "./schedule.ts";

test("preserves a different SIGAA location for each weekly meeting", () => {
  const detail = "IE - Bloco Exemplo - Sala 001 - Terça Horários 08:00 às 09:00IE - Bloco Exemplo - Sala 001 - Terça Horários 09:00 às 10:00Pavilhão de Aulas Teóricas - 999 - Quinta Horários 08:00 às 09:00Pavilhão de Aulas Teóricas - 999 - Quinta Horários 09:00 às 10:00";
  const meetings = parseLocatedScheduleDetail(detail);

  assert.deepEqual(meetings.map(({ dayLabel, start, end, location }) => ({ dayLabel, start, end, location })), [
    { dayLabel: "Terça", start: "08:00", end: "09:00", location: "IE - Bloco Exemplo - Sala 001" },
    { dayLabel: "Terça", start: "09:00", end: "10:00", location: "IE - Bloco Exemplo - Sala 001" },
    { dayLabel: "Quinta", start: "08:00", end: "09:00", location: "Pavilhão de Aulas Teóricas - 999" },
    { dayLabel: "Quinta", start: "09:00", end: "10:00", location: "Pavilhão de Aulas Teóricas - 999" },
  ]);
});

test("groups repeated weekly meetings that use the same classroom", () => {
  const groups = groupScheduleMeetingsByLocation([
    { day: 1, dayLabel: "Segunda", start: "08:00", end: "10:00", location: "Bloco Exemplo - Sala 999" },
    { day: 3, dayLabel: "Quarta", start: "08:00", end: "10:00", location: "Bloco Exemplo - Sala 999" },
    { day: 5, dayLabel: "Sexta", start: "08:00", end: "10:00", location: "Bloco Exemplo - Sala 999" },
  ]);

  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0].meetings.map((meeting) => meeting.dayLabel), ["Segunda", "Quarta", "Sexta"]);
});
