import assert from "node:assert/strict";
import test from "node:test";
import type { AcademicSnapshot } from "./academic-types.ts";
import { classesOnDay, upcomingClasses } from "./academic-insights.ts";

const snapshot = {
  period: "2026.2",
  courses: [{
    code: "DISC109",
    name: "Disciplina de teste",
    period: "2026.2",
    status: "MATR",
    schedule: "3M12",
    meetings: [{ day: 4, dayLabel: "Quinta", start: "07:00", end: "09:00", location: "Campus Exemplo - Sala 999" }],
  }],
} as AcademicSnapshot;

test("mantém as aulas do dia visíveis depois que o horário termina", () => {
  const lateTuesday = new Date(2026, 7, 11, 23, 30);
  assert.equal(classesOnDay(snapshot, lateTuesday).length, 1);
  assert.equal(classesOnDay(snapshot, lateTuesday)[0].dayOffset, 0);
  assert.equal(upcomingClasses(snapshot, lateTuesday).find((item) => item.meeting.day === 2)?.dayOffset, 7);
});

test("completa encontros ausentes usando o código de horário do SIGAA", () => {
  const tuesday = new Date(2026, 7, 11, 12, 0);
  const classes = classesOnDay(snapshot, tuesday);
  assert.equal(classes.length, 1);
  assert.equal(classes[0].meeting.dayLabel, "Terça");
});

test("usa o encontro duplicado que contém local no resumo do dia", () => {
  const meeting = { day: 3, dayLabel: "Quarta", start: "08:00", end: "10:00" };
  const withDuplicateMeetings = {
    ...snapshot,
    courses: [{
      ...snapshot.courses[0],
      schedule: "4M12",
      meetings: [meeting, { ...meeting, location: "Campus Exemplo - Sala 999" }],
    }],
  };
  const wednesday = new Date(2026, 7, 12, 9, 0);
  assert.equal(classesOnDay(withDuplicateMeetings, wednesday)[0].meeting.location, "Campus Exemplo - Sala 999");
});

test("infere o período atual quando o resumo do SIGAA não informa o período", () => {
  const withoutPeriod = { ...snapshot, period: "" };
  const wednesday = new Date(2026, 7, 12, 9, 0);
  assert.equal(classesOnDay(withoutPeriod, wednesday).length, 0);

  withoutPeriod.courses = [{
    ...snapshot.courses[0],
    schedule: "4M12",
    meetings: [{ day: 3, dayLabel: "Quarta", start: "09:00", end: "10:00" }],
  }];
  assert.equal(classesOnDay(withoutPeriod, wednesday).length, 1);
});
