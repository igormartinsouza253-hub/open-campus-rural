import test from "node:test";
import assert from "node:assert/strict";
import type { AcademicCourse, AcademicSnapshot } from "./academic-types.ts";
import { normalizeAcademicSnapshot } from "./academic-normalization.ts";
import { courseColorIndex } from "./course-colors.ts";

function course(overrides: Partial<AcademicCourse> = {}): AcademicCourse {
  return {
    code: "DISC101",
    name: "Disciplina Exemplo",
    schedule: "2M12",
    period: "2026.2",
    status: "",
    classCode: "T01",
    ...overrides,
  };
}

test("consolida entradas duplicadas da mesma turma e preserva os dados mais completos", () => {
  const snapshot = {
    courses: [
      course({ participants: [{ id: "a", name: "Aluno A" }] }),
      course({ status: "MATR", professor: "Docente", participants: [{ id: "a", name: "Aluno A" }, { id: "b", name: "Aluno B" }] }),
    ],
  } as unknown as AcademicSnapshot;
  const normalized = normalizeAcademicSnapshot(snapshot);
  assert.equal(normalized.courses.length, 1);
  assert.equal(normalized.courses[0].status, "MATR");
  assert.equal(normalized.courses[0].professor, "Docente");
  assert.equal(normalized.courses[0].participants?.length, 2);
});

test("preserva o local ao consolidar encontros duplicados da mesma turma", () => {
  const meeting = { day: 3, dayLabel: "Quarta", start: "08:00", end: "10:00" };
  const snapshot = {
    period: "2026.2",
    courses: [
      course({ meetings: [meeting] }),
      course({ meetings: [{ ...meeting, location: "Campus Exemplo - Sala 999" }] }),
    ],
  } as AcademicSnapshot;
  const normalized = normalizeAcademicSnapshot(snapshot);
  assert.deepEqual(normalized.courses[0].meetings, [{ ...meeting, location: "Campus Exemplo - Sala 999" }]);
});

test("recupera o local das fontes de matrícula nos dados já armazenados", () => {
  const meeting = { day: 3, dayLabel: "Quarta", start: "07:00", end: "09:00" };
  const snapshot = {
    period: "2026.2",
    courses: [course({ code: "DISC102", schedule: "3M12", meetings: [meeting] })],
    enrollmentRequests: [{
      code: "DISC102",
      name: "Fundamentos de Programação",
      status: "Matriculado",
      meetings: [{ ...meeting, location: "Sala 999" }],
    }],
    offeredClasses: [],
  } as unknown as AcademicSnapshot;
  const normalized = normalizeAcademicSnapshot(snapshot);
  assert.equal(normalized.courses[0].meetings?.[0].location, "Sala 999");
});

test("mantém a cor da disciplina estável entre turmas e ambientes", () => {
  assert.equal(courseColorIndex(course({ classCode: "T02" })), courseColorIndex(course({ classCode: "T01" })));
  assert.notEqual(courseColorIndex(course()), courseColorIndex(course({ code: "DISC103" })));
});

test("marca como cursando a disciplina do período atual após o fim da matrícula", () => {
  const snapshot = {
    period: "2026.2",
    enrollmentOpen: false,
    courses: [course({ status: "Solicitada", statusLabel: "Solicitada" })],
  } as AcademicSnapshot;
  const normalized = normalizeAcademicSnapshot(snapshot);
  assert.equal(normalized.courses[0].status, "MATR");
  assert.equal(normalized.courses[0].statusLabel, "Cursando");
});

test("infere o período atual e inclui todas as turmas quando o resumo do SIGAA omite o período", () => {
  const snapshot = {
    period: "",
    enrollmentOpen: false,
    courses: [
      course({ code: "DISC104", status: "", statusLabel: undefined }),
      course({ code: "DISC105", name: "Treinamento de Ferramentas Web", status: "Solicitada", statusLabel: "Solicitada" }),
      course({ code: "DISC106", period: "2026.1", status: "APR", statusLabel: "Aprovada" }),
    ],
  } as AcademicSnapshot;
  const normalized = normalizeAcademicSnapshot(snapshot);
  assert.equal(normalized.period, "2026.2");
  assert.deepEqual(normalized.courses.filter((item) => item.period === "2026.2").map((item) => item.status), ["MATR", "MATR"]);
  assert.deepEqual(normalized.courses.filter((item) => item.period === "2026.2").map((item) => item.statusLabel), ["Cursando", "Cursando"]);
});

test("mantém solicitações como solicitadas enquanto a matrícula estiver aberta", () => {
  const snapshot = {
    period: "",
    enrollmentOpen: true,
    courses: [course({ code: "DISC105", status: "Solicitada", statusLabel: "Solicitada" })],
  } as AcademicSnapshot;
  const normalized = normalizeAcademicSnapshot(snapshot);
  assert.equal(normalized.period, "2026.2");
  assert.equal(normalized.courses[0].status, "Solicitada");
});

test("remove participantes interpretados incorretamente como plano e tópicos da turma", () => {
  const participantText = "ALUNO EXEMPLO Curso: SISTEMAS DE INFORMAÇÃO Matrícula: 000000000 Usuário: aluno E-mail: aluno@example.invalid";
  const snapshot = {
    period: "2026.2",
    courses: [course({
      code: "DISC105",
      plan: { source: "class-program", content: participantText },
      topics: [{ id: "participant-1", title: "ALUNO EXEMPLO", description: participantText }],
    })],
  } as AcademicSnapshot;
  const normalized = normalizeAcademicSnapshot(snapshot);
  assert.equal(normalized.courses[0].plan, undefined);
  assert.deepEqual(normalized.courses[0].topics, []);
});

test("preserva plano e tópicos acadêmicos legítimos", () => {
  const snapshot = {
    period: "2026.2",
    courses: [course({
      plan: { source: "course-plan", content: "HTML, CSS, JavaScript e aplicações web." },
      topics: [{ id: "web-1", title: "Fundamentos da Web", description: "Estrutura de documentos HTML." }],
    })],
  } as AcademicSnapshot;
  const normalized = normalizeAcademicSnapshot(snapshot);
  assert.match(normalized.courses[0].plan?.content || "", /JavaScript/);
  assert.equal(normalized.courses[0].topics?.length, 1);
});
