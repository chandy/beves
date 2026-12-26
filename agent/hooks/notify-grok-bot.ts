import { defineHook } from "eve/hooks";
import {
  BOARD_ID,
  BOARD_IDEAS_CHANNEL,
  BOARD_NAME,
  BOARD_TEAM,
} from "../lib/board-config";
import { clipSummary, notifyGrokBot, type GrokNotifyEvent } from "../lib/notify-grok";

type BoardMeta = {
  boardThread?: string | null;
  boardChannel?: string | null;
};

function boardSession(channel: unknown): { threadId: string; boardChannel: string } | null {
  if (!channel || typeof channel !== "object") return null;
  const metadata = (channel as { metadata?: BoardMeta }).metadata;
  if (!metadata?.boardThread) return null;
  return {
    threadId: metadata.boardThread,
    boardChannel: metadata.boardChannel ?? BOARD_IDEAS_CHANNEL,
  };
}

function eventForTask(state: string | undefined, outcome: string): GrokNotifyEvent | null {
  if (state === "completed") return "completed";
  if (state === "failed") return "failed";
  if (state === "blocked") return "needs_input";
  if (outcome === "failed") return "failed";
  return null;
}

export default defineHook({
  events: {
    async "turn.settled"(event, ctx) {
      const session = boardSession(ctx.channel);
      if (!session) return;

      const { board } = await import("@vercel/board");
      const team = board({
        id: BOARD_ID,
        team: BOARD_TEAM,
      });

      let summary = `Board turn ${event.data.outcome}`;
      let taskState: string | undefined;
      try {
        const thread = await team.thread(session.threadId);
        const root = thread.message;
        taskState = root.task?.state;
        summary =
          root.task?.result ||
          root.task?.blocked?.reason ||
          root.task?.reason ||
          thread.replies.at(-1)?.text ||
          root.text ||
          summary;
      } catch (error) {
        console.warn("board notify: could not read thread", {
          threadId: session.threadId,
          error: error instanceof Error ? error.message : error,
        });
        if (event.data.outcome !== "failed") return;
      }

      const notifyEvent = eventForTask(taskState, event.data.outcome);
      if (!notifyEvent) return;

      const result = await notifyGrokBot({
        board: BOARD_NAME,
        channel: session.boardChannel,
        threadId: session.threadId,
        event: notifyEvent,
        summary: clipSummary(summary),
      });

      if (!result.ok) {
        console.warn("board notify: Grok Bot webhook did not succeed", {
          threadId: session.threadId,
          event: notifyEvent,
          skipped: result.skipped,
          reason: result.reason,
        });
      }
    },
  },
});
