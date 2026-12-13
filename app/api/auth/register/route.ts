import { registerSchema } from "@/lib/domain/validation";
import { registerUser } from "@/lib/domain/auth-service";
import { setSessionCookie } from "@/lib/auth";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(request: Request) {
  try {
    const body = registerSchema.parse(await request.json());
    const { user, session } = await registerUser(body);
    await setSessionCookie(session);
    return ok({ user }, 201);
  } catch (err) {
    return errorResponse(err);
  }
}
