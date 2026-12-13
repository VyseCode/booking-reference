import { requirePartner } from "@/lib/auth";
import { updatePropertySchema } from "@/lib/domain/validation";
import { deleteProperty, updateProperty } from "@/lib/domain/property-service";
import { errorResponse, ok } from "@/lib/errors";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePartner();
    const { id } = await context.params;
    const body = updatePropertySchema.parse(await request.json());
    return ok(await updateProperty(user.id, id, body));
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requirePartner();
    const { id } = await context.params;
    await deleteProperty(user.id, id);
    return ok({ deleted: true });
  } catch (err) {
    return errorResponse(err);
  }
}
