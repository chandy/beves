import board from "@eve/board";
import {
  BOARD_ID,
  BOARD_IDEAS_CHANNEL,
  BOARD_TEAM,
  BOARD_WATCH_CHANNEL,
} from "../lib/board-config";

const channelAccess = ["read", "post", "react", "label"] as const;

/**
 * Beves writes Board messages as `beves`. Access is limited to the ideas
 * channel and the watch-instruction channel. Slack sync is not enabled.
 */
export default board({
  id: BOARD_ID,
  team: BOARD_TEAM,
  profile: "beves",
  watchChannel: BOARD_WATCH_CHANNEL,
  can: {
    [BOARD_IDEAS_CHANNEL]: [...channelAccess],
    [BOARD_WATCH_CHANNEL]: ["read", "post", "label"],
  },
});
