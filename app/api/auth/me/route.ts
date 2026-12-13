import { getSessionUser } from "@/lib/auth";
import { getUserById, updateProfile } from "@/lib/domain/auth-service";
import { updateProfileSchema } from "@/lib/domain/validation";
import { errorResponse, ok, unauthorized } from "@/lib/errors";

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) return ok({ user: null });
    const user = await getUserById(session.id);
    return ok({ user });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session) throw unauthorized();
    const body = updateProfileSchema.parse(await request.json());
    const user = await updateProfile(session.id, body);
    return ok({ user });
  } catch (err) {
    return errorResponse(err);
  }
}
