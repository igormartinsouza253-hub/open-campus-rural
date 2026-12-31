export type LectureRecording = {
  id: string;
  noteId: string;
  courseCode: string;
  courseName: string;
  period: string;
  lessonLabel?: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number;
  createdAt: string;
  updatedAt: string;
};

export function recordingExtension(mimeType: string) {
  if (/mp4|m4a/i.test(mimeType)) return "m4a";
  if (/ogg/i.test(mimeType)) return "ogg";
  return "webm";
}
