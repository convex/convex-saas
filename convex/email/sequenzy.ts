const SEQUENZY_SEND_URL = "https://api.sequenzy.com/api/v1/transactional/send";

export interface SequenzyEmailOptions {
  from: string;
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function sendViaSequenzy(
  apiKey: string,
  options: SequenzyEmailOptions,
) {
  const body =
    options.html && options.html.length > 0
      ? options.html
      : `<pre>${escapeHtml(options.text ?? "")}</pre>`;

  const response = await fetch(SEQUENZY_SEND_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: options.from,
      to: options.to,
      subject: options.subject,
      body,
    }),
  });

  const data = (await response.json().catch(() => null)) as {
    success?: boolean;
    emailSendId?: string;
    error?: string;
  } | null;

  if (!response.ok || data?.success !== true || !data?.emailSendId) {
    const detail = data?.error || response.statusText || "Unexpected response";
    throw new Error(`Sequenzy send failed (${response.status}): ${detail}`);
  }

  return { id: data.emailSendId };
}
