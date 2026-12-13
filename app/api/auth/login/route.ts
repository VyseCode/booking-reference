import { loginSchema } from "@/lib/domain/validation";
import { loginUser } from "@/lib/domain/auth-service";
import { setSessionCookie } from "@/lib/auth";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(request: Request) {
  try {
    const body = loginSchema.parse(await request.json());
    const { user, session } = await loginUser(body);
    await setSessionCookie(session);
    return ok({ user });
  } catch (err) {
    return errorResponse(err);
  }
}
