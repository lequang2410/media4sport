import { logger } from "./logger";

/**
 * Gửi cảnh báo vận hành tức thì về Telegram Bot của Founder (Task 2.3 & Task 5.1).
 */
export async function sendOpsAlert(message: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_ALERT_CHAT_ID;

  logger.warn("[OPS ALERT] " + message);

  if (!token || !chatId) return;

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: `🚨 [Media4Sport Alert]\n${message}`,
      }),
    });
  } catch (err) {
    logger.error("Failed to send Telegram alert", {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
