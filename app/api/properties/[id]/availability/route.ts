import { z } from "zod";
import { getRoomAvailability } from "@/lib/domain/property-service";
import { dateISO } from "@/lib/domain/validation";
import { errorResponse, ok } from "@/lib/errors";

const querySchema = z.object({
  roomId: z.string().regex(/^[a-f\d]{24}$/i),
  from: dateISO,
  days: z.coerce.number().int().min(1).max(90).default(30),
}).strict();

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const parsed = querySchema.parse(Object.fromEntries(url.searchParams.entries()));
    return ok(await getRoomAvailability(id, parsed.roomId, parsed.from, parsed.days));
  } catch (err) {
    return errorResponse(err);
  }
}
