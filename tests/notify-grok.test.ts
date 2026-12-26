import assert from "node:assert/strict";
import { createServer } from "node:http";
import { describe, it } from "node:test";
import { clipSummary, notifyGrokBot } from "../agent/lib/notify-grok.ts";

describe("notifyGrokBot", () => {
  it("skips when webhook env is missing", async () => {
    const result = await notifyGrokBot(
      {
        board: "General",
        channel: "ideas",
        threadId: "msg_test",
        event: "completed",
        summary: "done",
      },
      { env: {} },
    );
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.skipped, true);
  });

  it("posts JSON with Bearer and X-Automation-Key", async () => {
    const received: {
      headers: Record<string, string | string[] | undefined>;
      body: string;
    }[] = [];

    const server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (chunk) => chunks.push(chunk as Buffer));
      req.on("end", () => {
        received.push({
          headers: req.headers,
          body: Buffer.concat(chunks).toString("utf8"),
        });
        res.writeHead(204);
        res.end();
      });
    });

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    assert.ok(address && typeof address === "object");

    try {
      const result = await notifyGrokBot(
        {
          board: "General",
          channel: "ideas",
          threadId: "msg_abc",
          event: "needs_input",
          summary: "Need a repo name",
        },
        {
          env: {
            GROK_BOT_WEBHOOK_URL: `http://127.0.0.1:${address.port}/hook`,
            GROK_BOT_WEBHOOK_KEY: "test-key",
          },
        },
      );
      assert.equal(result.ok, true);
      assert.equal(received.length, 1);
      assert.equal(received[0]?.headers.authorization, "Bearer test-key");
      assert.equal(received[0]?.headers["x-automation-key"], "test-key");
      assert.equal(received[0]?.headers["content-type"], "application/json");
      assert.deepEqual(JSON.parse(received[0]?.body ?? "{}"), {
        board: "General",
        channel: "ideas",
        threadId: "msg_abc",
        event: "needs_input",
        summary: "Need a repo name",
      });
    } finally {
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });

  it("retries a failed webhook and returns the failure without throwing", async () => {
    let calls = 0;
    const result = await notifyGrokBot(
      {
        board: "General",
        channel: "ideas",
        threadId: "msg_fail",
        event: "failed",
        summary: "could not finish",
      },
      {
        env: {
          GROK_BOT_WEBHOOK_URL: "http://127.0.0.1:9/hook",
          GROK_BOT_WEBHOOK_KEY: "test-key",
        },
        fetchImpl: async () => {
          calls += 1;
          return new Response("nope", { status: 503 });
        },
        sleep: async () => {},
      },
    );
    assert.equal(calls, 3);
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.skipped, false);
      assert.equal(result.status, 503);
    }
  });

  it("clips long summaries", () => {
    const clipped = clipSummary("x".repeat(400));
    assert.equal(clipped.length, 280);
    assert.ok(clipped.endsWith("…"));
  });
});
