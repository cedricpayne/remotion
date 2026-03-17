import express from "express";
import { renderMediaOnLambda } from "@remotion/lambda-client";
import type { AwsRegion } from "@remotion/lambda-client";
import crypto from "crypto";
import https from "https";
import http from "http";

const app = express();
app.use(express.json());

// ── Config from environment variables ──────────────────────────
const PORT = process.env.PORT || 3000;
const TELEGRAM_TOKEN = process.env.TELEGRAM_BOT_TOKEN!;
const AWS_REGION = (process.env.REMOTION_AWS_REGION || "us-east-1") as AwsRegion;
const FUNCTION_NAME = process.env.REMOTION_FUNCTION_NAME!;
const SERVE_URL = process.env.REMOTION_SERVE_URL!;
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || "remotion-telegram-secret";
const APP_URL = process.env.RAILWAY_PUBLIC_DOMAIN
  ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
  : process.env.APP_URL || `http://localhost:${PORT}`;

// ── Telegram helpers ───────────────────────────────────────────
function telegramApi(method: string, body: Record<string, unknown>): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = https.request(
      {
        hostname: "api.telegram.org",
        path: `/bot${TELEGRAM_TOKEN}/${method}`,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(data),
        },
      },
      (res) => {
        let result = "";
        res.on("data", (chunk) => (result += chunk));
        res.on("end", () => {
          try {
            resolve(JSON.parse(result));
          } catch {
            resolve(result);
          }
        });
      }
    );
    req.on("error", reject);
    req.write(data);
    req.end();
  });
}

async function sendMessage(chatId: number, text: string) {
  return telegramApi("sendMessage", { chat_id: chatId, text });
}

async function sendVideo(chatId: number, videoUrl: string) {
  return telegramApi("sendVideo", {
    chat_id: chatId,
    video: videoUrl,
    supports_streaming: true,
  });
}

async function sendChatAction(chatId: number, action: string) {
  return telegramApi("sendChatAction", { chat_id: chatId, action });
}

// ── GET / — Health check ───────────────────────────────────────
app.get("/", (_req, res) => {
  res.json({
    status: "ok",
    bot: TELEGRAM_TOKEN ? "configured" : "missing TELEGRAM_BOT_TOKEN",
    lambda: FUNCTION_NAME ? "configured" : "missing REMOTION_FUNCTION_NAME",
    serveUrl: SERVE_URL ? "configured" : "missing REMOTION_SERVE_URL",
  });
});

// ── POST /telegram — Receive Telegram updates ─────────────────
app.post("/telegram", async (req, res) => {
  res.sendStatus(200); // Acknowledge immediately

  try {
    const message = req.body.message;
    if (!message?.text) return;

    const chatId: number = message.chat.id;
    const text: string = message.text.trim();

    // /start command
    if (text === "/start") {
      await sendMessage(
        chatId,
        "Welcome! Send me any text and I'll turn it into a video.\n\n" +
          "Examples:\n" +
          '• "Hello World"\n' +
          '• "Happy Birthday|From all of us" (use | for subtitle)\n' +
          "\nCommands:\n" +
          "/start — This message\n" +
          "/status — Check bot status"
      );
      return;
    }

    // /status command
    if (text === "/status") {
      await sendMessage(
        chatId,
        `Bot: running\nLambda: ${FUNCTION_NAME || "not configured"}\nRegion: ${AWS_REGION}`
      );
      return;
    }

    // Skip other commands
    if (text.startsWith("/")) return;

    // Parse title|subtitle format
    const parts = text.split("|").map((s) => s.trim());
    const title = parts[0];
    const subtitle = parts[1] || undefined;

    if (!FUNCTION_NAME || !SERVE_URL) {
      await sendMessage(
        chatId,
        "Bot is not fully configured yet. Run /setup first (see README)."
      );
      return;
    }

    await sendChatAction(chatId, "upload_video");
    await sendMessage(chatId, "Rendering your video...");

    const result = await renderMediaOnLambda({
      region: AWS_REGION,
      functionName: FUNCTION_NAME,
      serveUrl: SERVE_URL,
      composition: "TelegramVideo",
      codec: "h264",
      inputProps: {
        title,
        subtitle,
      },
      webhook: {
        url: `${APP_URL}/webhook/render`,
        secret: WEBHOOK_SECRET,
        customData: { chatId },
      },
    });

    console.log(`Render started: ${result.renderId} for chat ${chatId}`);
  } catch (err) {
    console.error("Error handling Telegram message:", err);
  }
});

// ── POST /webhook/render — Receive Remotion render callbacks ──
app.post("/webhook/render", async (req, res) => {
  // Validate webhook signature
  const signature = req.headers["x-remotion-signature"] as string;
  if (signature && WEBHOOK_SECRET) {
    const hmac = crypto.createHmac("sha512", WEBHOOK_SECRET);
    const expected = `sha512=${hmac.update(JSON.stringify(req.body)).digest("hex")}`;
    if (signature !== expected) {
      console.warn("Invalid webhook signature");
      res.sendStatus(401);
      return;
    }
  }

  res.sendStatus(200);

  const payload = req.body;
  const chatId = payload.customData?.chatId as number;

  if (!chatId) {
    console.warn("Webhook received without chatId");
    return;
  }

  try {
    if (payload.type === "success") {
      const outputUrl = payload.outputUrl;
      if (outputUrl) {
        await sendVideo(chatId, outputUrl);
      } else {
        await sendMessage(chatId, "Video rendered but no URL available.");
      }
    } else if (payload.type === "error") {
      const errorMsg = payload.errors?.[0]?.message || "Unknown error";
      await sendMessage(chatId, `Render failed: ${errorMsg}`);
    } else if (payload.type === "timeout") {
      await sendMessage(chatId, "Render timed out. Try a shorter video.");
    }
  } catch (err) {
    console.error("Error handling render webhook:", err);
  }
});

// ── GET /setup/webhook — Register Telegram webhook ─────────────
app.get("/setup/webhook", async (_req, res) => {
  if (!TELEGRAM_TOKEN) {
    res.status(400).json({ error: "TELEGRAM_BOT_TOKEN not set" });
    return;
  }

  const webhookUrl = `${APP_URL}/telegram`;
  const result = await telegramApi("setWebhook", { url: webhookUrl });
  res.json({ webhookUrl, result });
});

// ── Start server ───────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`App URL: ${APP_URL}`);
  console.log(`Lambda function: ${FUNCTION_NAME || "NOT SET"}`);
  console.log(`Serve URL: ${SERVE_URL || "NOT SET"}`);
});
