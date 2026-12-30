import "server-only";

import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  academicProfiles,
  manualCalendarEvents,
  manualComplementaryActivities,
  manualCourseAssessments,
  manualCourseMeetings,
  manualCourses,
  noticeStates,
} from "@/db/schema";
import { buildManualAcademicSnapshot } from "@/lib/academic-manual";
import { getPortalNotices } from "@/lib/portal-notices";
import { getOfficialCalendar } from "@/lib/public-academic";

export async function loadUserAcademicSnapshot(userId: string) {
  const db = getDb();
  const [
    profileRows,
    courseRows,
    meetingRows,
    assessmentRows,
    eventRows,
    complementaryRows,
    noticeStateRows,
    officialCalendar,
    portalNotices,
  ] = await Promise.all([
    db.select().from(academicProfiles).where(eq(academicProfiles.userId, userId)).limit(1),
    db.select().from(manualCourses).where(eq(manualCourses.userId, userId)).orderBy(desc(manualCourses.period), asc(manualCourses.code)),
    db.select().from(manualCourseMeetings).where(eq(manualCourseMeetings.userId, userId)).orderBy(asc(manualCourseMeetings.day), asc(manualCourseMeetings.startTime)),
    db.select().from(manualCourseAssessments).where(eq(manualCourseAssessments.userId, userId)).orderBy(asc(manualCourseAssessments.createdAt)),
    db.select().from(manualCalendarEvents).where(eq(manualCalendarEvents.userId, userId)).orderBy(asc(manualCalendarEvents.startDate)),
    db.select().from(manualComplementaryActivities).where(eq(manualComplementaryActivities.userId, userId)).orderBy(desc(manualComplementaryActivities.createdAt)),
    db.select().from(noticeStates).where(eq(noticeStates.userId, userId)),
    getOfficialCalendar().catch(() => []),
    getPortalNotices().catch(() => []),
  ]);

  const stateByNoticeId = new Map(noticeStateRows.map((row) => [row.noticeId, row]));
  const notices = portalNotices.map((notice) => {
    const state = stateByNoticeId.get(notice.id);
    return state
      ? {
          ...notice,
          readAt: state.readAt ? state.readAt.toISOString() : undefined,
          archived: state.archived,
        }
      : notice;
  });

  const snapshot = buildManualAcademicSnapshot({
    profile: profileRows[0] ?? null,
    courses: courseRows,
    meetings: meetingRows,
    assessments: assessmentRows,
    events: eventRows,
    complementary: complementaryRows,
    officialCalendar,
    notices,
  });

  const hasData = Boolean(
    profileRows[0]
    || courseRows.length
    || eventRows.length
    || complementaryRows.length,
  );

  return {
    snapshot,
    hasData,
    sourceStatus: hasData ? "manual" : officialCalendar.length || notices.length ? "public" : "empty",
  };
}
