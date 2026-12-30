import { getPool } from "@/db";
import { requireNotesStorageSession } from "@/lib/auth";
import { getOneDriveConnection, validateOneDriveConnection } from "@/lib/onedrive";
import { handleApiError } from "@/lib/api-helpers";

export const maxDuration = 30;

export async function GET() {
  try {
    const session = await requireNotesStorageSession();
    const connection = await getOneDriveConnection(session.userId);
    if (!connection) return Response.json({ connected: false, connection: null });
    try {
      await validateOneDriveConnection(session.userId);
      return Response.json({ connected: true, connection: { email: connection.email, displayName: connection.display_name, scope: connection.scope } });
    } catch (error) {
      const message = error instanceof Error ? error.message : "UNKNOWN_ERROR";
      console.error("[onedrive/health]", message);
      const needsReconnect = /invalid_grant|AADSTS70008|AADSTS700082|decrypt|auth/i.test(message);
      return Response.json({ connected: false, needsReconnect, connection: { email: connection.email, displayName: connection.display_name }, error: needsReconnect ? "A autorização expirou. Reconecte sua conta." : "O OneDrive conectado não respondeu. Tente novamente." });
    }
  } catch (error) {
    console.error("[onedrive/status]", error instanceof Error ? error.message : error);
    return handleApiError(error, "Não foi possível consultar o OneDrive.");
  }
}

export async function DELETE() {
  try {
    const session = await requireNotesStorageSession();
    await getPool().query(`DELETE FROM onedrive_connections WHERE user_id=$1`, [session.userId]);
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleApiError(error, "Não foi possível desconectar o OneDrive.");
  }
}
