require("dotenv").config();

const express = require("express");
const cors = require("cors");
const QRCode = require("qrcode");
const {
  StandardCheckoutClient,
  Env,
  StandardCheckoutPayRequest
} = require("pg-sdk-node");

const app = express();
app.use(express.json({
  verify: (request, response, buffer) => {
    request.rawBody = buffer.toString("utf8");
  }
}));
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "http://localhost:8000" }));

const port = Number(process.env.PORT || 3000);
const env = process.env.PHONEPE_ENV === "SANDBOX" ? Env.SANDBOX : Env.PRODUCTION;
const clientId = process.env.PHONEPE_CLIENT_ID;
const clientSecret = process.env.PHONEPE_CLIENT_SECRET;
const clientVersion = Number(process.env.PHONEPE_CLIENT_VERSION || 1);
const redirectUrl = process.env.PHONEPE_REDIRECT_URL || "http://localhost:8000/#payment-result";
const merchantVpa = process.env.MERCHANT_UPI_VPA;
const merchantName = process.env.MERCHANT_NAME || "AN Fitness";

let phonePeClient;
function getPhonePeClient() {
  if (!clientId || !clientSecret) {
    throw new Error("PhonePe credentials are missing. Add PHONEPE_CLIENT_ID and PHONEPE_CLIENT_SECRET to .env.");
  }
  if (!phonePeClient) {
    phonePeClient = StandardCheckoutClient.getInstance(clientId, clientSecret, clientVersion, env);
  }
  return phonePeClient;
}

function requireAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("A valid positive payment amount is required.");
  }
  return Math.round(amount * 100);
}

app.get("/api/health", (request, response) => {
  response.json({ ok: true, configured: Boolean(clientId && clientSecret) });
});

app.post("/api/payments/create", async (request, response) => {
  try {
    const amountInPaise = requireAmount(request.body.amount);
    const orderId = `ANF-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const preferredMethod = String(request.body.method || "PhonePe").slice(0, 30);
    const redirect = new URL(redirectUrl);
    redirect.searchParams.set("orderId", orderId);
    redirect.searchParams.set("method", preferredMethod);
    redirect.hash = "payment-result";
    const payRequest = StandardCheckoutPayRequest.builder()
      .merchantOrderId(orderId)
      .amount(amountInPaise)
      .redirectUrl(redirect.toString())
      .build();
    const checkout = await getPhonePeClient().pay(payRequest);
    response.json({
      orderId,
      redirectUrl: checkout.redirectUrl,
      preferredMethod
    });
  } catch (error) {
    console.error("PhonePe create payment failed:", error);
    response.status(500).json({ error: error.message || "Could not create payment." });
  }
});

app.get("/api/payments/status/:orderId", async (request, response) => {
  try {
    const status = await getPhonePeClient().getOrderStatus(request.params.orderId);
    response.json(status);
  } catch (error) {
    console.error("PhonePe status check failed:", error);
    response.status(500).json({ error: error.message || "Could not check payment status." });
  }
});


      }
      const callback = getPhonePeClient().validateCallback(username, password, authorization, request.rawBody);
      console.log("Validated PhonePe callback:", callback.payload?.orderId, callback.payload?.state);
      response.status(200).json({ received: true });
    } catch (error) {
      console.error("Invalid PhonePe callback:", error);
      response.status(401).json({ error: "Invalid callback." });
    }
  });
});

app.get("/api/merchant-qr.png", async (request, response) => {
  if (!merchantVpa) {
    response.status(503).json({ error: "Set MERCHANT_UPI_VPA in .env or configure MERCHANT_QR_IMAGE_URL." });
    return;
  }
  const upiUri = `upi://pay?pa=${encodeURIComponent(merchantVpa)}&pn=${encodeURIComponent(merchantName)}&cu=INR`;
  const png = await QRCode.toBuffer(upiUri, { width: 420, margin: 2, color: { dark: "#172126", light: "#ffffff" } });
  response.type("png").send(png);
});

app.get(["/", "/index.html"], (request, response) => response.sendFile(`${__dirname}/index.html`));
app.get("/app.js", (request, response) => response.sendFile(`${__dirname}/app.js`));
app.get("/styles.css", (request, response) => response.sendFile(`${__dirname}/styles.css`));
app.get("/merchant-qr.png", (request, response) => response.sendFile(`${__dirname}/merchant-qr.png`));

app.use((error, request, response, next) => {
  console.error(error);
  response.status(500).json({ error: "Unexpected server error." });
});

app.listen(port, () => {
  console.log(`AN Fitness payment server listening on http://localhost:${port}`);
});
app.get("/api/merchant-qr", (request, response) => {
  const upiUri = merchantVpa
    ? `upi://pay?pa=${encodeURIComponent(merchantVpa)}&pn=${encodeURIComponent(merchantName)}&cu=INR`
    : null;
  response.json({
    qrImageUrl: process.env.MERCHANT_QR_IMAGE_URL || null,
    upiUri,
    merchantName,
    configured: Boolean(process.env.MERCHANT_QR_IMAGE_URL || upiUri)
  });

  app.post("/api/payments/webhook", (request, response) => {
    try {
      const username = process.env.PHONEPE_CALLBACK_USERNAME;
      const password = process.env.PHONEPE_CALLBACK_PASSWORD;
      const authorization = request.get("authorization");
      if (!username || !password || !authorization) {
        response.status(401).json({ error: "Callback credentials are not configured." });
        return;