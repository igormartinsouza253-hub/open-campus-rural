import { requireNotesStorageSession } from "@/lib/auth";
import { resolveUploadedItem, verifyUploadToken } from "@/lib/onedrive";

export async function GET(request: Request) {
  try {
    const session = await requireNotesStorageSession();
    const token = request.headers.get("x-upload-token") || "";
    const upload = verifyUploadToken(token, session.userId);
    const item = await resolveUploadedItem(session.userId, upload);
    return Response.json({ id: item.id, name: item.name, size: item.size });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const status = /TOKEN/.test(message) ? 401 : message === "UPLOAD_ITEM_NOT_READY" ? 202 : 500;
    return Response.json({ error: status === 202 ? "O OneDrive ainda está finalizando o arquivo." : status === 401 ? "A sessão de envio expirou." : "Não foi possível confirmar o arquivo no OneDrive." }, { status });
  }
}
