type ReconciledNote = { id: string; updatedAt: string };
type ReconciledModule = { id: string; name?: string; notes: ReconciledNote[] };
type ReconciledLink = { id: string };
type ReconciledReminder = { id: string };

type ReconciledNotebook = {
  id: string;
  code: string;
  period: string;
  custom?: boolean;
  sourceKey?: string;
  modules: ReconciledModule[];
  externalLinks?: ReconciledLink[];
  reminders?: ReconciledReminder[];
};

function normalizedCourseCode(code: string) {
  return code.trim().toLocaleUpperCase("pt-BR").replaceAll(/\s+/g, "");
}

export function academicNotebookSourceKey(period: string, code: string) {
  return `${period.trim()}|${normalizedCourseCode(code)}`;
}

export function academicNotebookId(period: string, code: string) {
  return `sigaa-${academicNotebookSourceKey(period, code).replaceAll(/[^a-zA-Z0-9-]/g, "-")}`;
}

function notebookIdentity(book: ReconciledNotebook) {
  if (book.custom && !book.sourceKey) return null;
  if (!book.period || !book.code) return null;
  return academicNotebookSourceKey(book.period, book.code);
}

function notebookWeight(book: ReconciledNotebook) {
  const notes = book.modules.reduce((total, module) => total + module.notes.length, 0);
  return notes * 1000 + book.modules.length * 10 + (book.externalLinks?.length || 0) * 2 + (book.reminders?.length || 0);
}

function mergeUniqueById<T extends { id: string }>(primary: T[] | undefined, secondary: T[] | undefined) {
  if (primary === undefined && secondary === undefined) return undefined;
  return [...new Map([...(secondary || []), ...(primary || [])].map((item) => [item.id, item])).values()];
}

function mergeModules(primary: ReconciledModule[], secondary: ReconciledModule[]) {
  const remaining = new Map(secondary.map((module) => [module.id, module]));
  const modules = primary.map((module) => {
    const other = remaining.get(module.id);
    remaining.delete(module.id);
    if (!other) return module;
    const notes = new Map(other.notes.map((note) => [note.id, note]));
    for (const note of module.notes) {
      const remote = notes.get(note.id);
      notes.set(note.id, !remote || note.updatedAt >= remote.updatedAt ? note : remote);
    }
    return { ...other, ...module, notes: [...notes.values()] };
  });
  return [...modules, ...remaining.values()];
}

function mergeDuplicate<T extends ReconciledNotebook>(first: T, second: T) {
  const [primary, secondary] = notebookWeight(first) >= notebookWeight(second) ? [first, second] : [second, first];
  return {
    ...secondary,
    ...primary,
    externalLinks: mergeUniqueById(primary.externalLinks, secondary.externalLinks),
    reminders: mergeUniqueById(primary.reminders, secondary.reminders),
    modules: mergeModules(primary.modules, secondary.modules),
  } as T;
}

export function consolidateAcademicNotebooks<T extends ReconciledNotebook>(books: T[]) {
  const result: T[] = [];
  const academicIndexes = new Map<string, number>();

  for (const book of books) {
    const identity = notebookIdentity(book);
    if (!identity) {
      result.push(book);
      continue;
    }
    const index = academicIndexes.get(identity);
    if (index === undefined) {
      academicIndexes.set(identity, result.length);
      result.push(book);
      continue;
    }
    result[index] = mergeDuplicate(result[index], book);
  }

  return result;
}
