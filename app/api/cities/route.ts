import { listCities } from "@/lib/domain/property-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    return ok({ cities: await listCities() });
  } catch (err) {
    return errorResponse(err);
  }
}
