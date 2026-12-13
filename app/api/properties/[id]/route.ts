import { getPropertyDetail } from "@/lib/domain/property-service";
import { errorResponse, notFound, ok } from "@/lib/errors";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const detail = await getPropertyDetail(id);
    if (!detail) throw notFound("Property not found");
    return ok(detail);
  } catch (err) {
    return errorResponse(err);
  }
}
