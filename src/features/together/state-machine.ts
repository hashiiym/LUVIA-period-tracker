/**
 * Luvia V1.1 — Couple Connect Lifecycle State Machine (PRD FR-09)
 * Pure domain transition rules. Database RPCs enforce the exact same
 * transitions atomically under row locks in Phase 4.
 */

import type { ConnectionStatus } from "@/types/domain";

export const TERMINAL_CONNECTION_STATUSES: readonly ConnectionStatus[] = [
  "cancelled",
  "expired",
  "disconnected",
  "blocked",
] as const;

const ALLOWED_TRANSITIONS: Record<ConnectionStatus, readonly ConnectionStatus[]> = {
  pending: ["awaiting_owner_approval", "cancelled", "expired", "blocked"],
  awaiting_owner_approval: ["active", "disconnected", "blocked"],
  active: ["paused", "disconnected", "blocked"],
  paused: ["active", "disconnected", "blocked"],
  cancelled: [],
  expired: [],
  disconnected: [],
  blocked: [],
};

export function canTransitionConnection(
  from: ConnectionStatus,
  to: ConnectionStatus,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function isTerminalConnectionStatus(status: ConnectionStatus): boolean {
  return TERMINAL_CONNECTION_STATUSES.includes(status);
}

/**
 * Invite acceptance alone NEVER grants health data access.
 * Only an `active` connection may read permitted summaries.
 */
export function mayReadPartnerSummary(status: ConnectionStatus): boolean {
  return status === "active";
}
