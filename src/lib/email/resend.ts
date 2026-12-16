import "server-only";

export type LeadEmailSendResult = "sent" | "failed" | "unavailable";

const RESEND_EMAILS_URL = "https://api.resend.com/emails";
const REQUEST_TIMEOUT_MS = 5_000;

/**
 * Sends a short acknowledgement email to a captured lead via the Resend REST API.
 * Returns a coarse status only — never throws and never exposes provider errors.
 * The Idempotency-Key header lets Resend deduplicate retries for the same lead
 * submission when supported.
 */
export async function sendLeadAcknowledgementEmail(params: {
  to: string;
  idempotencyKey: string;
}): Promise<LeadEmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();

  if (!apiKey || !from) {
    return "unavailable";
  }

  try {
    const response = await fetch(RESEND_EMAILS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `lead-ack-${params.idempotencyKey}`,
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: "We received your ModelMint follow-up request",
        text: [
          "Thanks for contacting ModelMint.",
          "",
          "We received your request for help with your AI cost optimization results and our team will review it.",
          "",
          "— The ModelMint team",
        ].join("\n"),
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    return response.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
