/**
 * Event seam: services publish domain events here.
 * Currently a logged no-op; a realtime gateway (SSE/WebSocket) can fan out
 * later without touching services or routes.
 */
export interface DomainEvent {
  type: string;
  entity: string;
  entityId: string;
  version: number;
  occurredAt: string;
  clientMutationId?: string;
  payload?: Record<string, unknown>;
}

export function publish(event: Omit<DomainEvent, "occurredAt"> & { occurredAt?: string }): void {
  const full: DomainEvent = { ...event, occurredAt: event.occurredAt ?? new Date().toISOString() };
  if (process.env.NODE_ENV !== "production") {
    console.debug("[tripnest:event]", full.type, full.entity, full.entityId);
  }
}
