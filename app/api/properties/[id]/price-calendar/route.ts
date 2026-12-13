import { z } from "zod";
import { getPriceCalendar } from "@/lib/domain/property-service";
import { dateISO } from "@/lib/domain/validation";
import { errorResponse, ok } from "@/lib/errors";

const querySchema = z.object({
  from: dateISO.optional(),
  days: z.coerce.number().int().min(1).max(90).default(30),
}).strict();

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const parsed = querySchema.parse(Object.fromEntries(url.searchParams.entries()));
    const from = parsed.from ?? new Date().toISOString().slice(0, 10);
    return ok(await getPriceCalendar(id, from, parsed.days));
  } catch (err) {
    return errorResponse(err);
  }
}
