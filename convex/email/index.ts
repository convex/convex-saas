import {
  AUTH_EMAIL,
  AUTH_RESEND_KEY,
  AUTH_SEQUENZY_KEY,
  EMAIL_PROVIDER,
} from "@cvx/env";
import { ERRORS } from "~/errors";
import { z } from "zod";
import { sendViaSequenzy } from "./sequenzy";

const ResendSuccessSchema = z.object({
  id: z.string(),
});
const ResendErrorSchema = z.union([
  z.object({
    name: z.string(),
    message: z.string(),
    statusCode: z.number(),
  }),
  z.object({
    name: z.literal("UnknownError"),
    message: z.literal("Unknown Error"),
    statusCode: z.literal(500),
    cause: z.any(),
  }),
]);

export type SendEmailOptions = {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
};

export async function sendEmail(options: SendEmailOptions) {
  const from = AUTH_EMAIL ?? "Convex SaaS <onboarding@resend.dev>";

  if (
    EMAIL_PROVIDER === "sequenzy" ||
    (!AUTH_RESEND_KEY && Boolean(AUTH_SEQUENZY_KEY))
  ) {
    if (!AUTH_SEQUENZY_KEY) {
      throw new Error(`Sequenzy - ${ERRORS.ENVS_NOT_INITIALIZED}`);
    }
    const data = await sendViaSequenzy(AUTH_SEQUENZY_KEY, {
      from,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
    });
    return { status: "success", data: { success: true, data } } as const;
  }

  if (!AUTH_RESEND_KEY) {
    throw new Error(`Resend - ${ERRORS.ENVS_NOT_INITIALIZED}`);
  }

  const email = { from, ...options };

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${AUTH_RESEND_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(email),
  });

  const data = await response.json();
  const parsedData = ResendSuccessSchema.safeParse(data);

  if (response.ok && parsedData.success) {
    return { status: "success", data: parsedData } as const;
  } else {
    const parsedErrorResult = ResendErrorSchema.safeParse(data);
    if (parsedErrorResult.success) {
      console.error(parsedErrorResult.data);
      throw new Error(ERRORS.AUTH_EMAIL_NOT_SENT);
    } else {
      console.error(data);
      throw new Error(ERRORS.AUTH_EMAIL_NOT_SENT);
    }
  }
}
