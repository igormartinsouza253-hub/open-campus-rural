export type NotebookExternalLink = { id: string; label: string; url: string };

export function reconcileNotebookMetadata<T>(local: T | undefined, remote: T | undefined) {
  return local === undefined ? remote : local;
}

export function normalizeNotebookLink(value: string) {
  const candidate = value.trim();
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate.match(/^https?:\/\//i) ? candidate : `https://${candidate}`);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function notebookLinkHost(value: string) {
  try { return new URL(value).hostname.replace(/^www\./, ''); }
  catch { return value; }
}
