/**
 * Shared Vercel Board conventions for Grok Bot, Beves, and local coding agents.
 * Override with env vars; never put secrets here.
 */

export const BOARD_TEAM = process.env.BOARD_TEAM ?? "chandys-projects";
export const BOARD_NAME = process.env.BOARD_NAME ?? "General";
/** Pin General by immutable ID so a rename cannot retarget Beves. */
export const BOARD_ID =
  process.env.BOARD_ID ?? "brd_0f29a2be-8a95-46c8-909e-6e0413a3d6db";
export const BOARD_IDEAS_CHANNEL = process.env.BOARD_IDEAS_CHANNEL ?? "ideas";
export const BOARD_WATCH_CHANNEL = "eve-config/watches";

/** Chris's Vercel user principal. Grok Bot writes Board threads as this owner. */
export const BOARD_TASK_OWNER =
  process.env.BOARD_TASK_OWNER ?? "vercel:user:aObPxC2NQiIGqXFuRFpoKEJe";

export const BOARD_LABEL_STATUS = "status";
export const BOARD_LABEL_AGENT = "agent";
export const BOARD_STATUS_IDLE = "idle";
export const BOARD_STATUS_READY = "ready";
export const BOARD_AGENT_BEVES = "beves";
export const BOARD_AGENT_LOCAL = "local";

export const READY_TASK_LABELS = {
  [BOARD_LABEL_STATUS]: BOARD_STATUS_READY,
  [BOARD_LABEL_AGENT]: BOARD_AGENT_BEVES,
} as const;

export function boardTaskOwners(): string[] {
  const extra = process.env.BOARD_TASK_OWNERS?.split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (extra && extra.length > 0) return extra;
  return [BOARD_TASK_OWNER];
}
