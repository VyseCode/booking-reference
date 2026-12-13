import { requirePartner } from "@/lib/auth";
import { createPropertySchema } from "@/lib/domain/validation";
import { createProperty, listPartnerProperties } from "@/lib/domain/property-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requirePartner();
    return ok(await listPartnerProperties(user.id));
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requirePartner();
    const body = createPropertySchema.parse(await request.json());
    return ok(await createProperty(user.id, body), 201);
  } catch (err) {
    return errorResponse(err);
  }
}
