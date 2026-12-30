import test from "node:test";
import assert from "node:assert/strict";
import {
  buildManualAcademicSnapshot,
  computeCourseGradeGroups,
  manualAssessmentCreateSchema,
  manualComplementaryCreateSchema,
  manualCourseCreateSchema,
  manualEventCreateSchema,
  manualMeetingCreateSchema,
} from "./academic-manual.ts";

test("valida cadastro manual de disciplina e normaliza código", () => {
  const parsed = manualCourseCreateSchema.parse({
    code: "ex101",
    name: "Introdução à Computação",
    period: "2026.1",
    hours: 60,
  });
  assert.equal(parsed.code, "EX101");
  assert.equal(parsed.status, "CURSANDO");
  assert.equal(parsed.source, "manual");
});

test("rejeita horário de término menor ou igual ao início", () => {
  const result = manualMeetingCreateSchema.safeParse({
    courseId: "11111111-1111-4111-8111-111111111111",
    day: 1,
    startTime: "14:00",
    endTime: "12:00",
  });
  assert.equal(result.success, false);
});

test("valida avaliação, evento e atividade complementar", () => {
  assert.equal(
    manualAssessmentCreateSchema.safeParse({
      courseId: "11111111-1111-4111-8111-111111111111",
      label: "P1",
      grade: 8.5,
      weight: 2,
      maxGrade: 10,
    }).success,
    true,
  );
  assert.equal(
    manualEventCreateSchema.safeParse({
      title: "Prova P1",
      startDate: "15/05/2026",
      category: "exam",
    }).success,
    true,
  );
  assert.equal(
    manualComplementaryCreateSchema.safeParse({
      category: "Extensão",
      description: "Projeto de extensão fictício",
      hours: 20,
    }).success,
    true,
  );
});

test("calcula médias ponderadas por grupo e média final da disciplina", () => {
  const result = computeCourseGradeGroups([
    {
      id: "a1",
      courseId: "c1",
      groupLabel: "Unidade 1",
      label: "Prova 1",
      grade: 8,
      weight: 3,
      maxGrade: 10,
      dueDate: null,
    },
    {
      id: "a2",
      courseId: "c1",
      groupLabel: "Unidade 1",
      label: "Trabalho",
      grade: 4,
      weight: 1,
      maxGrade: 10,
      dueDate: null,
    },
    {
      id: "a3",
      courseId: "c1",
      groupLabel: "Unidade 2",
      label: "Prova 2",
      grade: null,
      weight: 1,
      maxGrade: 10,
      dueDate: "20/06/2026",
    },
  ]);

  assert.equal(result.gradeGroups.length, 2);
  assert.equal(result.gradeGroups[0]?.finalGrade, 7);
  assert.equal(result.gradeGroups[1]?.finalGrade, undefined);
  assert.equal(result.finalGrade, 7);
});

test("monta snapshot manual vazio para usuário novo sem dados pessoais", () => {
  const snapshot = buildManualAcademicSnapshot({
    profile: null,
    courses: [],
    meetings: [],
    assessments: [],
    events: [],
    complementary: [],
  });
  assert.equal(snapshot.courses.length, 0);
  assert.equal(snapshot.period, "");
  assert.equal("enrollment" in snapshot.student, false);
  assert.equal("birthDate" in snapshot.student, false);
  assert.equal("ira" in snapshot.student, false);
});

test("monta snapshot manual completo com disciplina, horário, nota, evento e horas", () => {
  const snapshot = buildManualAcademicSnapshot({
    profile: {
      courseName: "Curso Exemplo",
      currentPeriod: "2026.1",
      entryPeriod: "2025.1",
      curriculumCode: "2025",
      requiredHours: 120,
    },
    courses: [
      {
        id: "c1",
        code: "EX101",
        name: "Disciplina Exemplo",
        period: "2026.1",
        classCode: "T01",
        professor: "Docente Exemplo",
        status: "APROVADO",
        hours: 60,
        scheduleCode: "",
        attendancePercent: 92,
        startDate: null,
        endDate: null,
        source: "manual",
      },
    ],
    meetings: [
      {
        id: "m1",
        courseId: "c1",
        day: 2,
        dayLabel: "Terça",
        startTime: "10:00",
        endTime: "12:00",
        location: "Sala 999",
      },
    ],
    assessments: [
      {
        id: "a1",
        courseId: "c1",
        groupLabel: "Geral",
        label: "P1",
        grade: 9,
        weight: 1,
        maxGrade: 10,
        dueDate: null,
      },
    ],
    events: [
      {
        id: "e1",
        courseId: "c1",
        title: "Entrega do trabalho",
        description: "",
        startDate: "10/05/2026",
        endDate: "10/05/2026",
        category: "assignment",
        courseCode: "EX101",
      },
    ],
    complementary: [
      {
        id: "h1",
        submittedAt: "01/04/2026",
        category: "Ensino",
        type: "Monitoria",
        description: "Monitoria fictícia",
        hours: 30,
        status: "approved",
      },
    ],
  });

  assert.equal(snapshot.student.course, "Curso Exemplo");
  assert.equal(snapshot.period, "2026.1");
  assert.equal(snapshot.completedHours, 60);
  assert.equal(snapshot.integralizationPercent, 50);
  assert.equal(snapshot.courses[0]?.meetings?.[0]?.location, "Sala 999");
  assert.equal(snapshot.courses[0]?.grade, 9);
  assert.equal(snapshot.calendarEvents[0]?.title, "Entrega do trabalho");
  assert.equal(snapshot.complementaryActivities?.[0]?.approvedHours, 30);
});
