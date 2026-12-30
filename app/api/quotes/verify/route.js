import { NextResponse } from "next/server";
import crypto from "crypto";
import connectDB from "@/lib/mongodb";
import Quote from "@/models/Quote";
import QuoteOtp from "@/models/QuoteOtp";
import User from "@/models/User"; // ✅ ADD
import { getNextQuoteNumber } from "@/lib/getNextQuoteNumber";
import sendClientEmail from "@/lib/sendClientEmail";
import { quoteRequestTemplate } from "@/lib/notifications/quoteRequestTemplate";
import { customerQuoteAcknowledgementTemplate } from "@/lib/notifications/customerQuoteAcknowledgementTemplate";
import { sendAiSensyQuoteAlert } from "@/lib/notifications/sendAiSensyQuoteAlert";

export async function POST(req) {
  try {
    await connectDB();

    const body = await req.json();
    console.log("VERIFY: Received body:", body);

    const { quoteId, otp } = body;

    if (!quoteId || !otp) {
      console.log("VERIFY: Missing quoteId or OTP");
      return NextResponse.json(
        { error: "quoteId and OTP required" },
        { status: 400 }
      );
    }

    const otpHash = crypto.createHash("sha256").update(otp).digest("hex");
    console.log("VERIFY: Looking for OTP record with ID:", quoteId);

    const otpRecord = await QuoteOtp.findOne({
      _id: quoteId,
      otpHash,
      expiresAt: { $gt: new Date() },
      verified: false,
    });

    if (!otpRecord) {
      console.log("VERIFY: OTP record not found or invalid");
      return NextResponse.json(
        { error: "Invalid or expired OTP" },
        { status: 400 }
      );
    }

    console.log("VERIFY: OTP Record found!");
    console.log("VERIFY: quoteData exists?", !!otpRecord.quoteData);
    console.log(
      "VERIFY: quoteData keys:",
      otpRecord.quoteData ? Object.keys(otpRecord.quoteData) : "NULL"
    );

    // Mark OTP used
    otpRecord.verified = true;
    await otpRecord.save();
    console.log("VERIFY: OTP marked as verified");

    // ✅ ADD: Link quote to client if email belongs to a registered user
    // (only if clientUser not already present from init)
    let linkedClientUser = otpRecord.quoteData?.clientUser;

    if (!linkedClientUser && otpRecord.quoteData?.email) {
      try {
        const existingUser = await User.findOne({ email: otpRecord.quoteData.email })
          .select("_id")
          .lean();

        if (existingUser?._id) {
          linkedClientUser = existingUser._id;
          console.log("VERIFY: Linked clientUser:", existingUser._id.toString());
        } else {
          console.log("VERIFY: No user found for email, keeping as lead");
        }
      } catch (e) {
        console.log("VERIFY: client linking skipped due to error:", e?.message);
      }
    }


    if (linkedClientUser && otpRecord.quoteData?.gstin) {
      try {
        await User.updateOne(
          {
            _id: linkedClientUser,
            gstin: { $exists: false } // only update if not already set
          },
          {
            $set: {
              gstin: otpRecord.quoteData.gstin,
              company: otpRecord.quoteData.company // also sync the resolved name
            }
          }
        );
        console.log("VERIFY: GSTIN saved to user:", otpRecord.quoteData.gstin);
      } catch (e) {
        console.log("VERIFY: GSTIN save skipped:", e?.message);
      }
    }

    const modeOfTransport = otpRecord.quoteData?.modeOfTransport;
    const shipmentType = otpRecord.quoteData?.shipmentType;

    if (!modeOfTransport || !shipmentType || shipmentType === "Not set") {
      throw new Error(
        "modeOfTransport and shipmentType are required to generate quote number"
      );
    }
    const quoteNo = await getNextQuoteNumber({
     mode: modeOfTransport,
     trade: shipmentType, // import | export | courier → normalized internally
    });


    // Use the quoteData directly from the OTP record
    const quoteDataToSave = {
     ...otpRecord.quoteData,
      clientUser: linkedClientUser ?? undefined,
     quoteNo ,
     status: "pending",
     verifiedEmail: true,
     source: "CLIENT",
     assignedTo: null,
     createdBy:  null,
    };

    console.log(
      "VERIFY: Creating Quote with fields:",
      Object.keys(quoteDataToSave)
    );

    // Create final Quote
    const finalQuote = await Quote.create(quoteDataToSave);

    console.log("VERIFY: Quote created successfully with ID:", finalQuote._id);
    // Notify all configured sales recipients after the verified quote is saved.
    // WhatsApp failures are logged but must not prevent quote submission or emails.
    try {
      const whatsappResult = await sendAiSensyQuoteAlert(finalQuote);
      console.log("AISENSY QUOTE ALERT RESULT:", whatsappResult);
    } catch (whatsappError) {
      console.error("AISENSY QUOTE ALERT ERROR:", whatsappError?.message);
    }
    try {

  await sendClientEmail({
    to: process.env.SALES_TEAM_EMAIL,
    subject: `New Quote Request - ${finalQuote.company}`,
    html: quoteRequestTemplate(finalQuote)
  });

  console.log(
    "QUOTE NOTIFICATION SENT"
  );

} catch (emailError) {

  console.error(
    "QUOTE EMAIL FAILED:",
    emailError
  );

}
// Send acknowledgement email to the customer
try {
  if (finalQuote.email) {
    await sendClientEmail({
      to: finalQuote.email,
      subject: "We have received your quotation request | ONS Logistics India",
      html: customerQuoteAcknowledgementTemplate(finalQuote),
      includePermanentCC: false,
    });

    console.log(
      "CUSTOMER QUOTE ACKNOWLEDGEMENT SENT:",
      finalQuote.email
    );
  } else {
    console.warn(
      "CUSTOMER ACKNOWLEDGEMENT SKIPPED: Customer email missing"
    );
  }
} catch (customerEmailError) {
  console.error(
    "CUSTOMER ACKNOWLEDGEMENT EMAIL FAILED:",
    customerEmailError
  );
}
    // Remove OTP record
    await QuoteOtp.deleteOne({ _id: quoteId });
    console.log("VERIFY: OTP record deleted");

    return NextResponse.json({
      success: true,
      message: "OTP verified. Quote created successfully.",
      quoteId: finalQuote._id,
    });
  } catch (error) {
    console.error("VERIFY: OTP verification error:", error);
    console.error("VERIFY: Error details:", error.message);
    if (error.errors) {
      console.error(
        "VERIFY: Validation errors:",
        JSON.stringify(error.errors, null, 2)
      );
    }

    return NextResponse.json(
      { error: "Server error during OTP verification", details: error.message },
      { status: 500 }
    );
  }
}
