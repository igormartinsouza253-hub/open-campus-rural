import type { AcademicCourse, CoursePlan, CourseTopic } from "./academic-types.ts";

function participantSignalCount(value: string) {
  const signals = [
    /\bmatr[ií]cula\s*:/i,
    /\busu[aá]rio\s*:/i,
    /\be-?mail\s*:/i,
    /\bcurso\s*:/i,
  ];
  const emailCount = value.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi)?.length || 0;
  return signals.filter((pattern) => pattern.test(value)).length + Math.min(2, emailCount);
}

export function looksLikeParticipantRoster(value?: string) {
  if (!value) return false;
  return participantSignalCount(value) >= 2;
}

function sanitizePlan(plan?: CoursePlan) {
  if (!plan) return undefined;
  const clean: CoursePlan = {
    ...plan,
    syllabus: looksLikeParticipantRoster(plan.syllabus) ? undefined : plan.syllabus,
    objectives: looksLikeParticipantRoster(plan.objectives) ? undefined : plan.objectives,
    content: looksLikeParticipantRoster(plan.content) ? undefined : plan.content,
    methodology: looksLikeParticipantRoster(plan.methodology) ? undefined : plan.methodology,
    assessment: looksLikeParticipantRoster(plan.assessment) ? undefined : plan.assessment,
    references: plan.references?.filter((reference) => !looksLikeParticipantRoster(reference)),
  };
  if (!clean.references?.length) clean.references = undefined;
  return Object.entries(clean).some(([key, value]) => key !== "source" && (Array.isArray(value) ? value.length : Boolean(value)))
    ? clean
    : undefined;
}

function sanitizeTopics(topics?: CourseTopic[]) {
  return topics?.filter((topic) => !looksLikeParticipantRoster(`${topic.title} ${topic.description || ""}`));
}

export function sanitizeCourseLearningContent(course: AcademicCourse): AcademicCourse {
  return {
    ...course,
    plan: sanitizePlan(course.plan),
    topics: sanitizeTopics(course.topics),
  };
}
