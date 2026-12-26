export const GROK_NOTIFY_EVENTS = ["completed", "failed", "needs_input"] as const;

export type GrokNotifyEvent = (typeof GROK_NOTIFY_EVENTS)[number];

export type GrokNotifyPayload = {
  board: string;
  channel: string;
  threadId: string;
  event: GrokNotifyEvent;
  summary: string;
};

export type GrokNotifyResult =
  | { ok: true; status: number }
  | { ok: false; skipped: true; reason: string }
  | { ok: false; skipped: false; reason: string; status?: number };

const SUMMARY_MAX = 280;
const ATTEMPTS = 3;

export function clipSummary(text: string): string {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (trimmed.length <= SUMMARY_MAX) return trimmed;
  return `${trimmed.slice(0, SUMMARY_MAX - 1)}…`;
}

export function grokWebhookConfig(
  env: NodeJS.ProcessEnv = process.env,
): { url: string; key: string } | null {
  const url = env.GROK_BOT_WEBHOOK_URL?.trim();
  const key = env.GROK_BOT_WEBHOOK_KEY?.trim();
  if (!url || !key) return null;
  return { url, key };
}

async function postOnce(
  url: string,
  key: string,
  payload: GrokNotifyPayload,
  fetchImpl: typeof fetch,
): Promise<{ ok: boolean; status: number; reason?: string }> {
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${key}`,
      "x-automation-key": key,
    },
    body: JSON.stringify(payload),
  });
  if (response.ok) return { ok: true, status: response.status };
  return {
    ok: false,
    status: response.status,
    reason: `webhook HTTP ${response.status}`,
  };
}

/**
 * Notify Grok Bot after the Board thread already holds the result.
 * Failures are returned, never thrown, so a down webhook cannot undo Board writes.
 */
export async function notifyGrokBot(
  payload: GrokNotifyPayload,
  options: {
    env?: NodeJS.ProcessEnv;
    fetchImpl?: typeof fetch;
    sleep?: (ms: number) => Promise<void>;
  } = {},
): Promise<GrokNotifyResult> {
  const config = grokWebhookConfig(options.env ?? process.env);
  if (!config) {
    return {
      ok: false,
      skipped: true,
      reason: "GROK_BOT_WEBHOOK_URL or GROK_BOT_WEBHOOK_KEY is unset",
    };
  }

  const body: GrokNotifyPayload = {
    ...payload,
    summary: clipSummary(payload.summary || payload.event),
  };
  const fetchImpl = options.fetchImpl ?? fetch;
  const sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));

  let lastReason = "webhook failed";
  let lastStatus: number | undefined;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const result = await postOnce(config.url, config.key, body, fetchImpl);
      if (result.ok) return { ok: true, status: result.status };
      lastReason = result.reason ?? lastReason;
      lastStatus = result.status;
    } catch (error) {
      lastReason = error instanceof Error ? error.message : "webhook request failed";
    }
    if (attempt < ATTEMPTS) await sleep(250 * attempt);
  }

  return { ok: false, skipped: false, reason: lastReason, status: lastStatus };
}
