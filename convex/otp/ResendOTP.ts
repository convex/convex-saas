import { Email } from "@convex-dev/auth/providers/Email";
import { alphabet, generateRandomString } from "oslo/crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { Resend as ResendAPI } from "resend";
import { VerificationCodeEmail } from "./VerificationCodeEmail";
import {
  AUTH_EMAIL,
  AUTH_RESEND_KEY,
  AUTH_SEQUENZY_KEY,
  EMAIL_PROVIDER,
} from "@cvx/env";
import { sendViaSequenzy } from "@cvx/email/sequenzy";

export const ResendOTP = Email({
  id: "resend-otp",
  apiKey: AUTH_RESEND_KEY ?? AUTH_SEQUENZY_KEY,
  maxAge: 60 * 20,
  async generateVerificationToken() {
    return generateRandomString(8, alphabet("0-9"));
  },
  async sendVerificationRequest({
    identifier: email,
    provider,
    token,
    expires,
  }) {
    const from = AUTH_EMAIL ?? "Convex SaaS <onboarding@resend.dev>";
    const useSequenzy =
      EMAIL_PROVIDER === "sequenzy" ||
      (!AUTH_RESEND_KEY && Boolean(AUTH_SEQUENZY_KEY));

    if (useSequenzy) {
      if (!AUTH_SEQUENZY_KEY) {
        throw new Error("AUTH_SEQUENZY_KEY is not configured");
      }
      await sendViaSequenzy(AUTH_SEQUENZY_KEY, {
        from,
        to: [email],
        subject: `Sign in to Convex SaaS`,
        html: renderToStaticMarkup(
          VerificationCodeEmail({ code: token, expires }),
        ),
      });
      return;
    }

    const resend = new ResendAPI(provider.apiKey);
    const { error } = await resend.emails.send({
      // TODO: Update with your app name and email address
      from,
      to: [email],
      // TODO: Update with your app name
      subject: `Sign in to Convex SaaS`,
      react: VerificationCodeEmail({ code: token, expires }),
    });

    if (error) {
      throw new Error(JSON.stringify(error));
    }
  },
});
