import { requirePartner } from "@/lib/auth";
import { createRoomSchema } from "@/lib/domain/validation";
import { createRoom } from "@/lib/domain/property-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(request: Request) {
  try {
    const user = await requirePartner();
    const body = createRoomSchema.parse(await request.json());
    return ok(await createRoom(user.id, body), 201);
  } catch (err) {
    return errorResponse(err);
  }
}
