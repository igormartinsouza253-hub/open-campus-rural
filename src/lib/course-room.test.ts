import test from "node:test";
import assert from "node:assert/strict";
import type { AcademicCourse } from "./academic-types.ts";
import {
  activityBelongsToCourse,
  courseParticipantRole,
  coursePlanFromRows,
  courseTopicsFromProgramContent,
  effectiveCoursePlan,
  courseRoomId,
  nextCourseMeeting,
  upcomingMeetingLabel,
} from "./course-room.ts";

const course: AcademicCourse = {
  code: "DISC101",
  name: "Disciplina Exemplo",
  schedule: "2M12",
  period: "2026.2",
  status: "MATR",
  classCode: "T01",
  startDate: "10/08/2026",
  endDate: "12/12/2026",
  meetings: [
    { day: 1, dayLabel: "Segunda", start: "08:00", end: "10:00" },
    { day: 3, dayLabel: "Quarta", start: "08:00", end: "10:00" },
  ],
};

test("cria um identificador estável para a sala", () => {
  assert.equal(courseRoomId(course), "20262-disc101-t01");
});

test("respeita o início do período ao calcular a próxima aula", () => {
  const upcoming = nextCourseMeeting(course, new Date(2026, 6, 28, 10, 0));
  assert.ok(upcoming);
  assert.equal(upcoming.startsAt.getFullYear(), 2026);
  assert.equal(upcoming.startsAt.getMonth(), 7);
  assert.equal(upcoming.startsAt.getDate(), 10);
  assert.equal(upcoming.meeting.dayLabel, "Segunda");
});

test("identifica uma aula em andamento", () => {
  const upcoming = nextCourseMeeting(course, new Date(2026, 7, 10, 9, 0));
  assert.ok(upcoming);
  assert.equal(upcoming.ongoing, true);
  assert.equal(upcomingMeetingLabel(upcoming), "Agora, até 10:00");
});

test("não anuncia aulas depois do fim da turma", () => {
  assert.equal(nextCourseMeeting(course, new Date(2026, 11, 13, 10, 0)), null);
});

test("associa atividades pelo código e período oficiais", () => {
  assert.equal(activityBelongsToCourse({
    title: "Lista 1",
    course: "Descrição livre",
    dueDate: "20/08/2026",
    courseCode: "DISC101",
    period: "2026.2",
  }, course), true);
  assert.equal(activityBelongsToCourse({
    title: "Lista antiga",
    course: "DISC101",
    dueDate: "20/08/2025",
    courseCode: "DISC101",
    period: "2025.2",
  }, course), false);
});

test("identifica o professor da turma como docente", () => {
  const architecture = {
    ...course,
    professor: "Prof. Ana Exemplo",
  };
  assert.equal(courseParticipantRole({
    id: "teacher",
    name: "Ana Exemplo Departamento de Exemplo",
  }, architecture), "Docente");
  assert.equal(courseParticipantRole({
    id: "student",
    name: "Docente Auxiliar Exemplo",
  }, architecture), "Participante");
});

test("usa o programa da turma quando o plano de curso não existe", () => {
  const plan = effectiveCoursePlan({
    ...course,
    plan: undefined,
    topics: [{
      id: "topic-1",
      title: "Integrais definidas",
      description: "Aplicações geométricas",
      startDate: "10/08/2026",
      endDate: "14/08/2026",
    }],
  });
  assert.equal(plan?.source, "class-program");
  assert.match(plan?.content || "", /Integrais definidas/);
  assert.match(plan?.content || "", /Aplicações geométricas/);
});

test("interpreta rótulos e valores em linhas separadas do Visualizar Programa", () => {
  const plan = coursePlanFromRows([
    ["Ementa:", "Organização básica de computadores"],
    ["Objetivos:"],
    ["Compreender o funcionamento interno de uma CPU moderna."],
    ["Conteúdo:"],
    ["I – Organização Básica 1. Modelo de Von Neumann. II - Memória Cache 1. Hierarquia de memória."],
    ["Livro", "HENNESSY; PATTERSON. Organização e Projeto de Computadores."],
  ]);
  assert.equal(plan?.objectives, "Compreender o funcionamento interno de uma CPU moderna.");
  assert.match(plan?.content || "", /Organização Básica/);
  assert.equal(plan?.references?.length, 1);
});

test("transforma as unidades do programa em tópicos do cronograma", () => {
  const topics = courseTopicsFromProgramContent(
    "I – Organização Básica 1. Modelo de Von Neumann. II - Memória Cache 1. Hierarquia de memória.",
  );
  assert.equal(topics.length, 2);
  assert.match(topics[0].title, /Organização Básica/);
  assert.match(topics[1].title, /Memória Cache/);
});
