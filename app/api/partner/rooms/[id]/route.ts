import { requirePartner } from "@/lib/auth";
import { updateRoomSchema } from "@/lib/domain/validation";
import { deleteRoom, updateRoom } from "@/lib/domain/property-service";
import { errorResponse, ok } from "@/lib/errors";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePartner();
    const { id } = await context.params;
    const body = updateRoomSchema.parse(await request.json());
    return ok(await updateRoom(user.id, id, body));
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePartner();
    const { id } = await context.params;
    await deleteRoom(user.id, id);
    return ok({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
