"use client";

type UploadDestination = { courseCode: string; courseName: string; period: string; kind: "recording" | "material"; folderName?: string };
const wait = (milliseconds: number) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));

async function confirmUploadedItem(uploadToken: string) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch("/api/integrations/onedrive/uploads/status", { cache: "no-store", credentials: "same-origin", headers: { "x-upload-token": uploadToken } });
    const data = await response.json().catch(() => ({})) as { id?: string; error?: string };
    if (response.ok && data.id) return data.id;
    if (response.status !== 202) throw new Error(data.error || "O OneDrive não confirmou o arquivo enviado.");
    await wait(500 * (attempt + 1));
  }
  throw new Error("O OneDrive recebeu o áudio, mas ainda não confirmou o salvamento. Tente novamente em instantes.");
}

export async function uploadFileToOneDrive(file: Blob & { name?: string }, destination: UploadDestination, onProgress?: (value: number) => void) {
  const response = await fetch("/api/integrations/onedrive/uploads", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ fileName: file.name || "arquivo", sizeBytes: file.size, ...destination }) });
  const session = await response.json() as { uploadToken?: string; chunkBytes?: number; error?: string };
  if (!response.ok || !session.uploadToken || !session.chunkBytes) throw new Error(session.error || "Não foi possível iniciar o envio ao OneDrive.");
  let itemId = "";
  for (let start = 0; start < file.size; start += session.chunkBytes) {
    const end = Math.min(start + session.chunkBytes, file.size); const chunk = file.slice(start, end); let chunkResponse: Response | null = null;
    for (let attempt = 0; attempt < 4; attempt += 1) { chunkResponse = await fetch("/api/integrations/onedrive/uploads/chunk", { method: "PUT", credentials: "same-origin", cache: "no-store", headers: { "content-type": "application/octet-stream", "content-range": `bytes ${start}-${end - 1}/${file.size}`, "x-upload-token": session.uploadToken }, body: chunk }); if (chunkResponse.ok) break; const retryAfter = Number(chunkResponse.headers.get("retry-after")); await wait(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 700 * (attempt + 1)); }
    const data = await chunkResponse?.json().catch(() => ({})) as { id?: string; error?: string }; if (!chunkResponse?.ok) throw new Error(data.error || "Falha durante o envio retomável."); if (data.id) itemId = data.id; onProgress?.(Math.round((end / file.size) * 100));
  }
  if (!itemId) itemId = await confirmUploadedItem(session.uploadToken);
  return { itemId, uploadToken: session.uploadToken };
}
