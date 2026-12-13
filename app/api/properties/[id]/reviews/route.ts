import { listPropertyReviews } from "@/lib/domain/review-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return ok(await listPropertyReviews(id));
  } catch (err) {
    return errorResponse(err);
  }
}
