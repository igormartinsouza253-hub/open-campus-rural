import type { AcademicCourse, AcademicSnapshot, EnrollmentRequest, OfferedClass, ScheduleMeeting } from "./academic-types.ts";
import { mergeScheduleMeetings, scheduleMeetingLocation } from "./schedule.ts";

export type AcademicFactProvenance = Record<string, { source: string; confidence: number; observedAt: string }>;
export type AcademicCourseFact = { course: AcademicCourse; provenance: AcademicFactProvenance };

function normalizedClassCode(value?: string) {
  return (value || "").trim().replace(/^0+/, "") || "0";
}

function normalizedCourseCode(value: string) {
  return value.trim().toLocaleUpperCase("pt-BR").replace(/[.]\d$/, "");
}

function sameCourse(source: { code: string; classCode?: string }, course: AcademicCourse) {
  if (normalizedCourseCode(source.code) !== normalizedCourseCode(course.code)) return false;
  return !source.classCode || !course.classCode || normalizedClassCode(source.classCode) === normalizedClassCode(course.classCode);
}

function validProfessor(value?: string) {
  const professor = value?.replace(/\s+/g, " ").trim();
  return professor && !/^(?:docente|professor)(?:\s+n[aã]o\s+informad[oa])?$/i.test(professor) ? professor : undefined;
}

function sourceMeetings(source: EnrollmentRequest | OfferedClass) {
  return source.meetings || [];
}

export function buildAcademicCourseFacts(
  snapshot: AcademicSnapshot,
  storedFacts: AcademicCourseFact[] = [],
  observedAt = new Date().toISOString(),
) {
  return snapshot.courses.map((course): AcademicCourseFact => {
    const stored = storedFacts.filter((fact) => sameCourse(fact.course, course));
    const requests = (snapshot.enrollmentRequests || []).filter((source) => sameCourse(source, course));
    const offerings = (snapshot.offeredClasses || []).filter((source) => sameCourse(source, course));
    const teacher = course.participants?.find((participant) => /docente|professor/i.test(participant.role || ""));
    const candidates = [
      teacher && { value: validProfessor(teacher.name), source: "classroom-participants", confidence: 100 },
      ...requests.map((source) => ({ value: validProfessor(source.professor), source: "enrollment", confidence: 95 })),
      ...offerings.map((source) => ({ value: validProfessor(source.professor), source: "offering", confidence: 90 })),
      { value: validProfessor(course.professor), source: "course", confidence: 85 },
      ...stored.map((fact) => ({
        value: validProfessor(fact.course.professor),
        source: fact.provenance.professor?.source || "catalog",
        confidence: fact.provenance.professor?.confidence || 80,
      })),
    ].filter((candidate): candidate is { value: string; source: string; confidence: number } => Boolean(candidate?.value))
      .sort((first, second) => second.confidence - first.confidence);

    const relatedMeetings = [
      ...stored.flatMap((fact) => fact.course.meetings || []),
      ...offerings.flatMap(sourceMeetings),
      ...requests.flatMap(sourceMeetings),
      ...(course.meetings || []),
    ];
    const fallbackLocation = [...requests, ...offerings].find((source) => source.location)?.location;
    const meetings = mergeScheduleMeetings(relatedMeetings).map((meeting): ScheduleMeeting => ({
      ...meeting,
      location: meeting.location || scheduleMeetingLocation(relatedMeetings, meeting) || fallbackLocation,
    }));
    const professor = candidates[0];
    const previous = stored[0]?.course;
    const canonical = {
      ...previous,
      ...course,
      name: course.name || previous?.name || course.code,
      schedule: course.schedule || previous?.schedule || "",
      professor: professor?.value,
      meetings,
      plan: course.plan || previous?.plan,
      topics: course.topics?.length ? course.topics : previous?.topics,
      materials: course.materials?.length ? course.materials : previous?.materials,
      participants: course.participants?.length ? course.participants : previous?.participants,
      forums: course.forums?.length ? course.forums : previous?.forums,
    } satisfies AcademicCourse;
    return {
      course: canonical,
      provenance: {
        ...(stored[0]?.provenance || {}),
        ...(professor ? { professor: { source: professor.source, confidence: professor.confidence, observedAt } } : {}),
        meetings: { source: "unified-sigaa", confidence: meetings.some((meeting) => meeting.location) ? 95 : 80, observedAt },
      },
    };
  });
}

export function applyAcademicCourseCatalog(snapshot: AcademicSnapshot, storedFacts: AcademicCourseFact[] = []) {
  const facts = buildAcademicCourseFacts(snapshot, storedFacts);
  return { ...snapshot, courses: facts.map((fact) => fact.course) };
}
