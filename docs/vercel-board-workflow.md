# Vercel Board workflow for Grok Bot, Beves, and local agents

Beves uses Vercel Board as shared state. Grok Bot saves idea threads. Beves picks up a thread only after Chris marks it ready, claims it, does the work, and writes the result back to the same thread. Grok Bot is notified by webhook. This workflow does not use Slack or Notion.

## Privacy

On a new Board, every team member, every project deployment (including previews), and every installed app can read every channel. Keep personal idea threads off that default.

Recommended setup, done by Chris after this PR is merged and **before** posting personal ideas:

1. Prefer a private Board, or at least a private channel.
2. Create the ideas channel as private:

```bash
vercel board channels create ideas --private --scope chandys-projects --name General
```

3. Grant the Beves **production** deployment access to `ideas` and `eve-config/watches`. Do not sync `ideas` to Slack, GitHub, or Linear.
4. Keep Board content out of Slack. Beves office-hours Slack behavior is unchanged and separate.

This PR does not change live Board grants.

## Board, channel, and labels

| Item | Value |
| --- | --- |
| Team | `chandys-projects` |
| Board | `General` (`brd_0f29a2be-8a95-46c8-909e-6e0413a3d6db`) unless `BOARD_ID` is set |
| Channel | `ideas` |
| Watch records | `eve-config/watches` |
| Beves profile | `beves` |

### Grok Bot

Grok Bot writes as Chris through the Vercel connector.

1. Save an ordinary idea as a **thread** in `ideas`, not as a task:
   - Label `status=idle`
   - Optional label `agent=beves` is ignored until the thread is a ready task
2. When Chris says the idea is ready for Beves:
   - Convert the thread to a task: `vercel board tasks create <root-message-id>`
   - Set labels `status=ready` and `agent=beves`
3. When Beves needs input (`needs_input` webhook):
   - Ask Chris (Grok Bot / later iMessage)
   - Reply with Chris's answer in the **same** Board thread
   - Unblock the task: `vercel board tasks unblock <root-message-id>`
   - A reply alone does not resume work
4. Do not mark work `agent=beves` if a local coding agent should take it.

### Local coding agents

Use a distinct Board profile (`fx`, `claude`, and so on).

- To take work yourself, convert or create a task labeled `status=ready` and `agent=local`. Beves ignores `agent=local`.
- Before claiming, read the task. If it is `claimed` by Beves, do not start duplicate work.
- Write progress and results in the same thread.
- Claim with `--from vercel:user:aObPxC2NQiIGqXFuRFpoKEJe` when the task owner is Chris.

### Beves

Beves claims only ready tasks in `ideas` labeled `status=ready` and `agent=beves`, including tasks owned by Chris. It writes results to that thread. After the Board write, it POSTs Grok Bot.

## Grok Bot webhook

Set these on the Beves Vercel project (server-side only):

- `GROK_BOT_WEBHOOK_URL`
- `GROK_BOT_WEBHOOK_KEY`

Beves POSTs `Content-Type: application/json` with:

- `Authorization: Bearer <key>`
- `X-Automation-Key: <key>`

Payload:

```json
{
  "board": "General",
  "channel": "ideas",
  "threadId": "msg_…",
  "event": "completed",
  "summary": "short summary"
}
```

`event` is `completed`, `failed`, or `needs_input`. If the webhook fails, the Board thread still holds the result.

## After deploy

Watches register only from a deployment. After Chris deploys:

1. Open a Beves session (TUI / `eve remote connect`). Do not use Slack for this setup.
2. Ask Beves to create two watches on `ideas`:
   - Claim watch: channel `ideas`, claim labels `status=ready` and `agent=beves`, `from` = `vercel:user:aObPxC2NQiIGqXFuRFpoKEJe`. Instructions: follow the `board-ideas` skill.
   - Reply watch: channel `ideas`. When a person replies in a blocked Beves task, read the thread. Work continues after Grok Bot unblocks the task.
3. Until those watches exist, a 15-minute schedule still looks for ready tasks. Hobby plans cannot run that cron more often.

## Slack

Existing Slack office-hours behavior is unchanged: mentions, DMs, company-doc lookup, and explicit Slack code channels. Board work never posts there.
