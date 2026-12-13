import { requireUser } from "@/lib/auth";
import { createReviewSchema } from "@/lib/domain/validation";
import { createReview } from "@/lib/domain/review-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = createReviewSchema.parse(await request.json());
    const review = await createReview(user.id, body);
    return ok({ review }, 201);
  } catch (err) {
    return errorResponse(err);
  }
}
