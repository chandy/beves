import { boardChannel } from "@eve/board/channel";
import { defineSchedule } from "eve/schedules";
import {
  BOARD_ID,
  BOARD_IDEAS_CHANNEL,
  BOARD_TEAM,
  READY_TASK_LABELS,
  boardTaskOwners,
} from "../lib/board-config";

const board = boardChannel();

/**
 * Hobby Vercel crons run at most every 15 minutes. Watches (once created after
 * deploy) wake Beves immediately; this poller is the backup so ready tasks
 * still start if a watch is missing.
 */
export default defineSchedule({
  cron: "*/15 * * * *",
  async run({ to, waitUntil, appAuth }) {
    waitUntil(
      (async () => {
        const { board: connectBoard } = await import("@vercel/board");
        const team = connectBoard({ id: BOARD_ID, team: BOARD_TEAM });
        let tasks: { message: { id: string } }[] = [];
        try {
          ({ tasks } = await team.tasks.list({
            channel: BOARD_IDEAS_CHANNEL,
            state: "ready",
            label: [
              `status=${READY_TASK_LABELS.status}`,
              `agent=${READY_TASK_LABELS.agent}`,
            ],
            limit: 5,
          }));
        } catch (error) {
          console.warn("board poller: could not list ready idea tasks", {
            error: error instanceof Error ? error.message : error,
          });
          return;
        }

        const owners = boardTaskOwners().join(", ");
        for (const task of tasks) {
          const threadId = task.message.id;
          await to(board, { thread: threadId }).send(
            [
              `A ready Board task is waiting in thread ${threadId}.`,
              "Claim it with claim_task (pass from owners if needed), do the work, write progress and the result in this same thread, then complete_task, block_task, or fail_task.",
              `If you claim from a queue, use channel ${BOARD_IDEAS_CHANNEL}, labels status=ready and agent=beves, and from: ${owners}.`,
              "Do not send this Board workflow to Slack. Ordinary idle ideas stay untouched.",
            ].join(" "),
            { auth: appAuth },
          );
        }
      })(),
    );
  },
});
