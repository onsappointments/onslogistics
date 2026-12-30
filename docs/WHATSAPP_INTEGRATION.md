# AiSensy WhatsApp quote alerts

The public Request a Quote flow verifies the customer's email OTP before creating the final Quote. Once that Quote document is created, the verification route sends the sales alert to every configured number.

## Vercel environment variables

Add these to the Vercel project (Production/Preview as appropriate):

- `AISENSY_API_KEY`: the project's AiSensy API Campaign key. Keep it server-side; do not use a `NEXT_PUBLIC_` prefix.
- `AISENSY_QUOTE_CAMPAIGN_NAME`: exact name of the **Live** API Campaign in AiSensy.
- `AISENSY_SALES_NUMBERS`: comma-separated sales mobile numbers. Use international format, for example `+919876543210,+919876543211,+919876543212`.

The helper normalizes 10-digit Indian mobile numbers to `+91`, removes duplicates, and sends one API request per distinct number.

## AiSensy template requirements

Create and approve a WhatsApp utility template, then create an API Campaign using that template and set the campaign to **Live**.

The integration currently sends six body parameters in this exact order:

1. Quote reference
2. Company
3. Contact name
4. Phone
5. Transport mode
6. Route (from country → to country)

Example template body:

```text
New website quote request received.

Quote: {{1}}
Company: {{2}}
Contact: {{3}}
Phone: {{4}}
Transport: {{5}}
Route: {{6}}

Please follow up with this lead.
```

The number and order of placeholders in the approved template must match the six values above. If your approved template differs, update the `templateParams` array in `lib/notifications/sendAiSensyQuoteAlert.js` to match it exactly.

## Trigger and failure handling

- The trigger runs only after email OTP verification and successful quote creation.
- All configured sales numbers are attempted independently; a failure for one number does not stop attempts to the others.
- AiSensy HTTP/API errors are logged. They do not fail the quote submission or interrupt the existing Brevo email notifications.
- AiSensy's successful API response means the message was accepted/queued, not that WhatsApp delivery is confirmed. Check the AiSensy campaign report for delivery status.

## Scope

This phase sends sales alerts to three fixed configured numbers only. It does not implement lead assignment, round-robin distribution, customer WhatsApp acknowledgements, or inbound WhatsApp reply handling.
