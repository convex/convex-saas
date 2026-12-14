import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { sendViaSequenzy } from "./sequenzy";

describe("sendViaSequenzy", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("posts transactional payload and returns send id", async () => {
    let url = "";
    let init: RequestInit | undefined;
    globalThis.fetch = (async (input: string | URL | Request, opts?: RequestInit) => {
      url = String(input);
      init = opts;
      return new Response(JSON.stringify({ success: true, emailSendId: "send_7" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const res = await sendViaSequenzy("seq_live_test", {
      from: "Convex SaaS <noreply@example.com>",
      to: "user@example.com",
      subject: "Verify",
      html: "<p>Hello</p>",
    });

    assert.equal(url, "https://api.sequenzy.com/api/v1/transactional/send");
    assert.equal(res.id, "send_7");
    assert.equal((init?.headers as Record<string, string> | undefined)?.Authorization, "Bearer seq_live_test");
  });

  it("throws on API failure without leaking key", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ success: false, error: "Invalid key" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;

    await assert.rejects(
      () =>
        sendViaSequenzy("seq_live_secret_value", {
          from: "noreply@example.com",
          to: "user@example.com",
          subject: "Verify",
          html: "<p>Hello</p>",
        }),
      (err: Error) => {
        assert.match(err.message, /401/);
        assert.ok(!err.message.includes("seq_live_secret_value"));
        return true;
      },
    );
  });

  it("rejects 200 responses without explicit success and emailSendId", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;

    await assert.rejects(
      () =>
        sendViaSequenzy("seq_live_test", {
          from: "noreply@example.com",
          to: "user@example.com",
          subject: "Verify",
          text: "Code <1234>",
        }),
      (err: Error) => {
        assert.match(err.message, /Sequenzy send failed \(200\)/);
        return true;
      },
    );
  });

  it("escapes plain text fallback when html is empty", async () => {
    let body = "";
    globalThis.fetch = (async (_input: string | URL | Request, opts?: RequestInit) => {
      body = String(opts?.body ?? "");
      return new Response(JSON.stringify({ success: true, emailSendId: "send_9" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const res = await sendViaSequenzy("seq_live_test", {
      from: "noreply@example.com",
      to: "user@example.com",
      subject: "Plain",
      html: "",
      text: "Hello <world> & team",
    });

    assert.equal(res.id, "send_9");
    assert.equal(JSON.parse(body).body, "<pre>Hello &lt;world&gt; &amp; team</pre>");
  });
});
