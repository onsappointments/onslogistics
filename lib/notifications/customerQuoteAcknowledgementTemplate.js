
const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

export const customerQuoteAcknowledgementTemplate = (quote) => {
  const baseUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.onslog.com"
  )
    .trim()
    .replace(/\/+$/, "");

  const firstName = escapeHtml(quote.firstName || "there");
  const quoteNo = escapeHtml(quote.quoteNo || "Pending");

  const servicesUrl = `${baseUrl}/services`;
  const resourcesUrl = `${baseUrl}/resources`;
  const appointmentUrl = `${baseUrl}/book-appointment`;
  const contactUrl = `${baseUrl}/contact`;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your quotation request has been received</title>
</head>

<body style="margin:0;padding:0;background:#f3f5f9;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">

<table role="presentation" width="100%" cellpadding="0" cellspacing="0"
  style="background:#f3f5f9;padding:30px 12px;">
  <tr>
    <td align="center">

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
        style="max-width:640px;background:#ffffff;border-radius:14px;overflow:hidden;">

        <!-- HEADER -->
        <tr>
          <td align="center" style="background:#0b2347;padding:28px 20px;">
            <img
              src="${baseUrl}/logo.png"
              alt="ONS Logistics India"
              width="150"
              style="display:block;max-width:150px;height:auto;border:0;"
            />
          </td>
        </tr>

        <!-- HERO -->
        <tr>
          <td style="padding:38px 32px 24px;">

            <div style="font-size:12px;font-weight:bold;letter-spacing:1.5px;color:#2563eb;text-transform:uppercase;margin-bottom:14px;">
              QUOTATION REQUEST RECEIVED
            </div>

            <h1 style="font-size:27px;line-height:1.3;color:#102b50;margin:0 0 18px;">
              Thank you for choosing ONS Logistics India.
            </h1>

            <p style="font-size:15px;line-height:1.8;color:#4b5563;margin:0 0 14px;">
              Hello ${firstName},
            </p>

            <p style="font-size:15px;line-height:1.8;color:#4b5563;margin:0 0 14px;">
              Thank you for reaching out to ONS Logistics India
              for your shipping and logistics requirements.
            </p>

            <p style="font-size:15px;line-height:1.8;color:#4b5563;margin:0;">
              We have successfully received your quotation request.
              Our team will review your shipment requirements and
              get in touch with you as soon as possible.
            </p>

          </td>
        </tr>

        <!-- REFERENCE -->
        <tr>
          <td style="padding:0 32px 26px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
              style="background:#eff6ff;border:1px solid #dbeafe;border-radius:10px;">
              <tr>
                <td style="padding:18px 20px;">
                  <p style="font-size:12px;color:#64748b;margin:0 0 6px;">
                    YOUR QUOTATION REFERENCE
                  </p>
                  <p style="font-size:19px;font-weight:bold;color:#1d4ed8;margin:0;">
                    ${quoteNo}
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- NEXT STEPS -->
        <tr>
          <td style="padding:0 32px 30px;">

            <h2 style="font-size:19px;color:#102b50;margin:0 0 16px;">
              What happens next?
            </h2>

            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">

              <tr>
                <td width="34" valign="top" style="padding:8px 0;">
                  <div style="background:#dbeafe;color:#1d4ed8;width:27px;height:27px;line-height:27px;text-align:center;border-radius:50%;font-weight:bold;">
                    1
                  </div>
                </td>
                <td style="padding:8px 0;font-size:14px;line-height:1.7;color:#4b5563;">
                  Our team reviews your shipment details and requirements.
                </td>
              </tr>

              <tr>
                <td width="34" valign="top" style="padding:8px 0;">
                  <div style="background:#dbeafe;color:#1d4ed8;width:27px;height:27px;line-height:27px;text-align:center;border-radius:50%;font-weight:bold;">
                    2
                  </div>
                </td>
                <td style="padding:8px 0;font-size:14px;line-height:1.7;color:#4b5563;">
                  We evaluate suitable logistics solutions for your shipment.
                </td>
              </tr>

              <tr>
                <td width="34" valign="top" style="padding:8px 0;">
                  <div style="background:#dbeafe;color:#1d4ed8;width:27px;height:27px;line-height:27px;text-align:center;border-radius:50%;font-weight:bold;">
                    3
                  </div>
                </td>
                <td style="padding:8px 0;font-size:14px;line-height:1.7;color:#4b5563;">
                  A representative contacts you regarding your quotation.
                </td>
              </tr>

            </table>

          </td>
        </tr>

        <!-- EXPLORE ONS -->
        <tr>
          <td style="background:#f8fafc;padding:30px 32px;">

            <h2 style="font-size:20px;color:#102b50;margin:0 0 8px;">
              Meanwhile, explore ONS Logistics.
            </h2>

            <p style="font-size:14px;line-height:1.7;color:#64748b;margin:0 0 22px;">
              Discover our services, logistics tools and resources
              while our team works on your request.
            </p>

            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">

              <tr>
                <td style="padding:0 0 12px;">
                  <a href="${servicesUrl}"
                    style="display:block;background:#ffffff;border:1px solid #e2e8f0;border-radius:9px;padding:16px;text-decoration:none;">
                    <strong style="font-size:15px;color:#1d4ed8;">
                      Explore Our Services →
                    </strong>
                    <br />
                    <span style="font-size:13px;line-height:1.6;color:#64748b;">
                      Freight forwarding, customs clearance and logistics solutions.
                    </span>
                  </a>
                </td>
              </tr>

              <tr>
                <td style="padding:0 0 12px;">
                  <a href="${resourcesUrl}"
                    style="display:block;background:#ffffff;border:1px solid #e2e8f0;border-radius:9px;padding:16px;text-decoration:none;">
                    <strong style="font-size:15px;color:#1d4ed8;">
                      Visit Our Knowledge Hub →
                    </strong>
                    <br />
                    <span style="font-size:13px;line-height:1.6;color:#64748b;">
                      Shipping guides, trade insights, FAQs and useful resources.
                    </span>
                  </a>
                </td>
              </tr>

              <tr>
                <td style="padding:0 0 12px;">
                  <a href="${appointmentUrl}"
                    style="display:block;background:#ffffff;border:1px solid #e2e8f0;border-radius:9px;padding:16px;text-decoration:none;">
                    <strong style="font-size:15px;color:#1d4ed8;">
                      Book an Appointment →
                    </strong>
                    <br />
                    <span style="font-size:13px;line-height:1.6;color:#64748b;">
                      Arrange a conversation with our logistics team.
                    </span>
                  </a>
                </td>
              </tr>

              <tr>
                <td>
                  <a href="${contactUrl}"
                    style="display:block;background:#ffffff;border:1px solid #e2e8f0;border-radius:9px;padding:16px;text-decoration:none;">
                    <strong style="font-size:15px;color:#1d4ed8;">
                      Contact Our Team →
                    </strong>
                    <br />
                    <span style="font-size:13px;line-height:1.6;color:#64748b;">
                      Have a question? We would be happy to assist.
                    </span>
                  </a>
                </td>
              </tr>

            </table>

          </td>
        </tr>

        <!-- CONTACT FOOTER -->
        <tr>
          <td style="background:#0b2347;padding:30px 28px;text-align:center;">

            <h2 style="font-size:18px;color:#ffffff;margin:0 0 10px;">
              Need assistance?
            </h2>

            <p style="font-size:13px;line-height:1.8;color:#cbd5e1;margin:0 0 18px;">
              You can reply to this email or reach our team directly.
            </p>

            <p style="font-size:13px;line-height:2;color:#ffffff;margin:0;">
              <a href="mailto:sales@onslog.com" style="color:#bfdbfe;text-decoration:none;">
                sales@onslog.com
              </a>
              <br />
              <a href="mailto:info@onslog.com" style="color:#bfdbfe;text-decoration:none;">
                info@onslog.com
              </a>
              <br />
              <a href="tel:18008907365" style="color:#bfdbfe;text-decoration:none;">
                1800-890-7365
              </a>
              <br />
              Ludhiana, Punjab, India
            </p>

            <div style="border-top:1px solid #29415f;margin:24px 0 16px;"></div>

            <p style="font-size:11px;line-height:1.7;color:#94a3b8;margin:0;">
              © ${new Date().getFullYear()} ONS Logistics India.
              All rights reserved.
              <br />
              Your trusted partner in global logistics.
            </p>

          </td>
        </tr>

      </table>

    </td>
  </tr>
</table>

</body>
</html>
`;
};
