const AISENSY_API_URL = "https://backend.aisensy.com/campaign/t1/api/v2";

const clean = (value, fallback = "Not provided") => {
  const normalized = String(value ?? "").trim();
  return normalized || fallback;
};

const normalizeIndianNumber = (value) => {
  const raw = String(value ?? "").trim();
  if (!raw) return null;

  const compact = raw.replace(/[\s()-]/g, "");
  if (compact.startsWith("+")) return /^\+\d{8,15}$/.test(compact) ? compact : null;
  if (!/^\d{10,15}$/.test(compact)) return null;

  // AiSensy accepts Indian numbers without a country code, but always
  // send an explicit +91 for 10-digit Indian mobile numbers.
  return compact.length === 10 ? \`+91\${compact}\` : \`+\${compact}\`;
};

/**
 * Sends one approved AiSensy API campaign to each configured sales number.
 *
 * Required environment variables:
 *   AISENSY_API_KEY
 *   AISENSY_QUOTE_CAMPAIGN_NAME
 *   AISENSY_SALES_NUMBERS (comma-separated mobile numbers)
 *
 * The approved campaign template must have these six body parameters,
 * in this exact order:
 *   1. Quote reference  2. Company  3. Contact name
 *   4. Phone            5. Transport mode  6. Route
 */
export async function sendAiSensyQuoteAlert(quote) {
  const apiKey = process.env.AISENSY_API_KEY?.trim();
  const campaignName = process.env.AISENSY_QUOTE_CAMPAIGN_NAME?.trim();
  const configuredNumbers = (process.env.AISENSY_SALES_NUMBERS || "")
    .split(",")
    .map(normalizeIndianNumber)
    .filter(Boolean);
  const recipients = [...new Set(configuredNumbers)];

  if (!apiKey || !campaignName || recipients.length === 0) {
    console.warn(
      "AISENSY QUOTE ALERT SKIPPED: Configure AISENSY_API_KEY, AISENSY_QUOTE_CAMPAIGN_NAME and AISENSY_SALES_NUMBERS."
    );
    return { configured: false, sent: 0, failed: 0 };
  }

  const contactName =
    quote.contactPerson ||
    quote.contactName ||
    quote.name ||
    quote.firstName ||
    quote.company ||
    "Website lead";
  const route = \`\${clean(quote.fromCountry)} → \${clean(quote.toCountry)}\`;
  const templateParams = [
    clean(quote.quoteNo),
    clean(quote.company),
    clean(contactName),
    clean(quote.phone),
    clean(quote.modeOfTransport),
    route,
  ];

  const results = await Promise.allSettled(
    recipients.map(async (destination) => {
      const response = await fetch(AISENSY_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiKey,
          campaignName,
          destination,
          userName: clean(contactName, "ONS Logistics lead").slice(0, 256),
          source: "ONS Logistics Website - Request a Quote",
          templateParams,
        }),
        signal: AbortSignal.timeout(12000),
      });

      const responseBody = await response.json().catch(() => ({}));
      if (!response.ok || responseBody.success === false || responseBody.errorCode) {
        throw new Error(
          \`AiSensy rejected recipient \${destination} (HTTP \${response.status}): \${responseBody.message || responseBody.errorMessage || "Unknown API error"}\`
        );
      }

      return { destination, submittedMessageId: responseBody.submitted_message_id };
    })
  );

  const sent = results.filter((result) => result.status === "fulfilled").length;
  const failed = results.length - sent;

  results.forEach((result) => {
    if (result.status === "fulfilled") {
      console.info("AISENSY QUOTE ALERT ACCEPTED:", result.value.destination);
    } else {
      console.error("AISENSY QUOTE ALERT FAILED:", result.reason?.message);
    }
  });

  return { configured: true, sent, failed };
}
