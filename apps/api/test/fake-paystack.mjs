// A stand-in for the Paystack API, for tests and offline development.
// It answers the calls the API makes (initialize, verify), serves a tiny checkout
// page with Pay / Cancel, and sends signed webhooks like Paystack does.
//
//   FAKE_PAYSTACK_SECRET=sk_test_fake node test/fake-paystack.mjs
//   then run the API with PAYSTACK_SECRET_KEY=sk_test_fake PAYSTACK_BASE_URL=http://localhost:4010
//
// Test-only controls: POST /__control/<reference>/succeed?webhook=0|1, /fail, /amount?kobo=N,
// GET /__control/<reference>, POST /__control/down, /__control/up.
import http from "node:http";
import { createHmac } from "node:crypto";

const PORT = Number(process.env.FAKE_PAYSTACK_PORT ?? 4010);
const SECRET = process.env.FAKE_PAYSTACK_SECRET ?? "sk_test_fake";
const WEBHOOK_URL = process.env.FAKE_PAYSTACK_WEBHOOK_URL ?? "http://localhost:4000/api/v1/payments/paystack/webhook";
const transactions = new Map();
let down = false;

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { "content-type": "application/json", ...headers });
  res.end(JSON.stringify(body));
};
const readBody = (req) =>
  new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => resolve(raw));
  });

function complete(tx, status) {
  tx.status = status;
  tx.paid_at = status === "success" ? new Date().toISOString() : null;
  tx.channel = tx.channels?.[0] ?? "card";
}

async function webhook(tx) {
  const body = JSON.stringify({ event: "charge.success", data: publicTx(tx) });
  const signature = createHmac("sha512", SECRET).update(body).digest("hex");
  const response = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "content-type": "application/json", "x-paystack-signature": signature },
    body,
  });
  return response.status;
}

const publicTx = (tx) => ({
  reference: tx.reference,
  status: tx.status,
  amount: tx.chargedAmount ?? tx.amount,
  currency: tx.currency,
  paid_at: tx.paid_at,
  channel: tx.channel,
  customer: { email: tx.email },
  metadata: tx.metadata,
});

const page = (tx) => `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Fake Paystack</title>
<body style="font-family:system-ui;max-width:420px;margin:48px auto;padding:0 16px">
<p style="color:#888">Fake Paystack (test)</p>
<h1>Pay ₦${(tx.amount / 100).toLocaleString("en-NG")}</h1>
<p>${tx.email}<br>Channels: ${tx.channels ? tx.channels.join(", ") : "all"}</p>
<form method="post" action="/pay/${tx.reference}/success"><button style="font-size:18px;padding:12px 24px">Pay</button></form>
<form method="post" action="/pay/${tx.reference}/cancel"><button style="margin-top:12px">Cancel payment</button></form>`;

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const parts = url.pathname.split("/").filter(Boolean);
    const raw = await readBody(req);

    if (parts[0] === "__control") {
      if (parts[1] === "down") return ((down = true), send(res, 200, { down }));
      if (parts[1] === "up") return ((down = false), send(res, 200, { down }));
      const tx = transactions.get(parts[1]);
      if (!tx) return send(res, 404, { message: "no such transaction" });
      if (req.method === "GET") return send(res, 200, tx);
      if (parts[2] === "succeed") {
        complete(tx, "success");
        const status = url.searchParams.get("webhook") === "0" ? null : await webhook(tx);
        return send(res, 200, { webhookStatus: status });
      }
      if (parts[2] === "webhook") return send(res, 200, { webhookStatus: await webhook(tx) });
      if (parts[2] === "fail") return (complete(tx, "failed"), send(res, 200, {}));
      if (parts[2] === "amount") return ((tx.chargedAmount = Number(url.searchParams.get("kobo"))), send(res, 200, {}));
      return send(res, 404, {});
    }

    if (parts[0] === "pay") {
      const tx = transactions.get(parts[1]);
      if (!tx) return send(res, 404, { message: "no such transaction" });
      if (req.method === "GET") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        return res.end(page(tx));
      }
      if (parts[2] === "success") {
        complete(tx, "success");
        await webhook(tx).catch(() => null);
        const back = new URL(tx.callback_url);
        back.searchParams.set("trxref", tx.reference);
        back.searchParams.set("reference", tx.reference);
        res.writeHead(302, { location: back.toString() });
        return res.end();
      }
      if (parts[2] === "cancel") {
        res.writeHead(302, { location: tx.metadata?.cancel_action ?? tx.callback_url });
        return res.end();
      }
    }

    if (req.headers.authorization !== `Bearer ${SECRET}`) {
      return send(res, 401, { status: false, message: "Invalid key" });
    }
    if (down) return send(res, 500, { status: false, message: "Fake Paystack is down" });

    if (req.method === "POST" && url.pathname === "/transaction/initialize") {
      const body = JSON.parse(raw || "{}");
      if (!body.email || !Number.isInteger(body.amount) || !body.reference) {
        return send(res, 400, { status: false, message: "email, amount and reference are required" });
      }
      if (transactions.has(body.reference)) {
        return send(res, 400, { status: false, message: "Duplicate Transaction Reference" });
      }
      transactions.set(body.reference, { ...body, status: "abandoned", paid_at: null, channel: null });
      return send(res, 200, {
        status: true,
        message: "Authorization URL created",
        data: {
          authorization_url: `http://localhost:${PORT}/pay/${body.reference}`,
          access_code: body.reference,
          reference: body.reference,
        },
      });
    }

    if (req.method === "POST" && url.pathname === "/refund") {
      const body = JSON.parse(raw || "{}");
      const tx = transactions.get(body.transaction);
      if (!tx || tx.status !== "success") {
        return send(res, 400, { status: false, message: "Transaction not found or not successful" });
      }
      tx.refundedAmount = body.amount ?? tx.amount;
      return send(res, 200, {
        status: true,
        message: "Refund has been queued for processing",
        data: { transaction: { reference: tx.reference }, amount: tx.refundedAmount, status: "pending" },
      });
    }

    if (req.method === "GET" && parts[0] === "transaction" && parts[1] === "verify") {
      const tx = transactions.get(decodeURIComponent(parts[2] ?? ""));
      if (!tx) return send(res, 400, { status: false, message: "Transaction reference not found" });
      return send(res, 200, { status: true, message: "Verification successful", data: publicTx(tx) });
    }

    send(res, 404, { status: false, message: `fake paystack: no ${req.method} ${url.pathname}` });
  })
  .listen(PORT, () => console.log(`fake Paystack on http://localhost:${PORT}`));
