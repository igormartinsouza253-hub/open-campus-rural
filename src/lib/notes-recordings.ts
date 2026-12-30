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
  transcript: string;
  summary: string;
  status: "ready" | "processing" | "complete" | "error";
  createdAt: string;
  updatedAt: string;
};

export function recordingExtension(mimeType: string) {
  if (/mp4|m4a/i.test(mimeType)) return "m4a";
  if (/ogg/i.test(mimeType)) return "ogg";
  return "webm";
}

export function localLectureSummary(transcript: string) {
  const sentences = transcript.replace(/\s+/g, " ").match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((item) => item.trim()).filter(Boolean) || [];
  if (!sentences.length) return "";
  const keywords = new Map<string, number>();
  for (const word of transcript.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]{5,}/g) || []) keywords.set(word, (keywords.get(word) || 0) + 1);
  const ranked = sentences.map((sentence, index) => ({ sentence, index, score: (sentence.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z]{5,}/g) || []).reduce((sum, word) => sum + (keywords.get(word) || 0), 0) / Math.max(1, sentence.length) }));
  const selected = ranked.sort((a, b) => b.score - a.score).slice(0, Math.min(6, Math.max(2, Math.ceil(sentences.length * .18)))).sort((a, b) => a.index - b.index);
  return `## Resumo da aula\n\n${selected.map((item) => `- ${item.sentence}`).join("\n")}\n\n## Para revisar\n\n- Identifique os conceitos centrais e transforme-os em perguntas.\n- Confira exemplos, fórmulas e datas mencionadas durante a aula.`;
}
