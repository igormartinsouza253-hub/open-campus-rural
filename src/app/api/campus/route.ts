import { requireAppUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";
import { getCampusData } from "@/lib/campus";

export async function GET() {
  try {
    await requireAppUser();
    return Response.json(await getCampusData());
  } catch (error) {
    return handleApiError(error, "Não foi possível carregar os serviços do campus.");
  }
}
