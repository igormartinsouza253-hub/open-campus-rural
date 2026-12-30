import assert from "node:assert/strict";
import test from "node:test";
import type { AcademicCourse, AcademicSnapshot } from "./academic-types.ts";
import { applyAcademicCourseCatalog, buildAcademicCourseFacts } from "./academic-course-catalog.ts";

function course(overrides: Partial<AcademicCourse> = {}): AcademicCourse {
  return { code: "DISC101", name: "Disciplina Exemplo", schedule: "HORARIO-EXEMPLO", period: "2026.2", status: "MATR", classCode: "T01", ...overrides };
}

function snapshot(overrides: Partial<AcademicSnapshot> = {}) {
  return {
    student: { name: "Aluno", enrollment: "1", course: "Sistemas" },
    period: "2026.2",
    pendingActivities: 0,
    activities: [],
    courses: [course()],
    calendarEvents: [],
    curriculum: [],
    workload: [],
    enrollmentRequests: [],
    offeredClasses: [],
    notices: [],
    ...overrides,
  } as AcademicSnapshot;
}

test("prioriza o docente confirmado na turma virtual", () => {
  const facts = buildAcademicCourseFacts(snapshot({
    courses: [course({ professor: undefined, participants: [{ id: "p", name: "Prof. Exemplo A", role: "Docente" }] })],
    enrollmentRequests: [{ code: "DISC101", name: "Disciplina Exemplo", classCode: "T01", professor: "Professor antigo", status: "Matriculado", meetings: [] }],
  }));
  assert.equal(facts[0].course.professor, "Prof. Exemplo A");
  assert.equal(facts[0].provenance.professor.source, "classroom-participants");
});

test("preserva o professor canônico quando uma sincronização parcial omite o campo", () => {
  const stored = buildAcademicCourseFacts(snapshot({ courses: [course({ professor: "Prof. Exemplo B" })] }));
  const hydrated = applyAcademicCourseCatalog(snapshot({ courses: [course({ professor: undefined })] }), stored);
  assert.equal(hydrated.courses[0].professor, "Prof. Exemplo B");
});

test("não mistura professores de turmas diferentes da mesma disciplina", () => {
  const stored = buildAcademicCourseFacts(snapshot({ courses: [course({ classCode: "T02", professor: "Docente da turma 01" })] }));
  const hydrated = applyAcademicCourseCatalog(snapshot({ courses: [course({ classCode: "T01", professor: undefined })] }), stored);
  assert.equal(hydrated.courses[0].professor, undefined);
});

test("local e plano recém-coletados prevalecem sobre o catálogo antigo", () => {
  const stored = buildAcademicCourseFacts(snapshot({
    courses: [course({
      meetings: [{ day: 3, dayLabel: "Quarta", start: "08:00", end: "10:00", location: "Sala Exemplo A" }],
      plan: { syllabus: "Ementa antiga" },
    })],
  }));
  const hydrated = applyAcademicCourseCatalog(snapshot({
    courses: [course({
      meetings: [{ day: 3, dayLabel: "Quarta", start: "08:00", end: "10:00", location: "Sala Exemplo B" }],
      plan: { syllabus: "Ementa nova" },
    })],
  }), stored);

  assert.equal(hydrated.courses[0].meetings?.[0].location, "Sala Exemplo B");
  assert.equal(hydrated.courses[0].plan?.syllabus, "Ementa nova");
});
