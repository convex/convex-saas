const SEQUENZY_SEND_URL = "https://api.sequenzy.com/api/v1/transactional/send";

export interface SequenzyEmailOptions {
  from: string;
  to: string | string[];
  subject: string;
  html: string;
}

export async function sendViaSequenzy(
  apiKey: string,
  options: SequenzyEmailOptions,
) {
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
      body: options.html,
    }),
  });

  const data = (await response.json().catch(() => null)) as {
    success?: boolean;
    emailSendId?: string;
    error?: string;
  } | null;

  if (!response.ok || data?.success === false) {
    const detail = data?.error || response.statusText || "Unknown error";
    throw new Error(`Sequenzy send failed (${response.status}): ${detail}`);
  }

  return { id: data?.emailSendId ?? "sequenzy-sent" };
}
