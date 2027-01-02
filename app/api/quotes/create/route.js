import { canCreateQuote } from "@/lib/quotePermissions.mjs";
import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import Quote from "@/models/Quote";
import Job from "@/models/Job";
import User from "@/models/User";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/authOptions";
import { getNextQuoteNumber } from "@/lib/getNextQuoteNumber";
import CompanyGST from "@/models/CompanyGST";

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export async function POST(req) {
  try {
    await connectDB();

    const session = await getServerSession(authOptions);

    // 🔐 Admin check
    const actor = session?.user?.id ? await User.findById(session.user.id).select("role adminType permissions").lean() : null;
    const isAuthorizedAdmin = canCreateQuote(actor);

    if (!isAuthorizedAdmin) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 403 }
      );
    }

    const data = await req.json();
    // Social attribution can only be written by the protected conversion endpoint.
    if (data.socialEnquiryId || data.socialBranch || data.socialPlatform || data.socialMailbox || data._id) return NextResponse.json({error:"Use the social enquiry conversion workflow"},{status:400});
    console.log("ADMIN CREATE QUOTE: received keys:", Object.keys(data));

    // ── REQUIRED FIELDS ──────────────────────────────────────────
    const requiredFields = [
      "fromCountry", "toCountry",
      "item", "modeOfTransport", "company", "email",
    ];

    const missing = requiredFields.filter(
      (f) => !data[f] || data[f].toString().trim() === ""
    );

    if (missing.length > 0) {
      return NextResponse.json(
        { success: false, error: `Missing fields: ${missing.join(", ")}` },
        { status: 400 }
      );
    }

    // ── GSTIN RESOLUTION ─────────────────────────────────────────
const submittedGstin = data.gstin?.toUpperCase().trim();

if (submittedGstin) {
  // Validate GSTIN format
  if (!GSTIN_RE.test(submittedGstin)) {
    return NextResponse.json(
      {
        success: false,
        error: "Invalid GSTIN format.",
      },
      {
        status: 400,
      }
    );
  }

  // Look up the Company Master
  const companyMaster = await CompanyGST.findOne({
    gstin: submittedGstin,
  })
    .select("name state")
    .lean();

  if (companyMaster) {
    console.log(
      `COMPANY MASTER: "${data.company}" → "${companyMaster.name}"`
    );

    // Always use the official company name
    data.company = companyMaster.name;
  }

  data.gstin = submittedGstin;
} else {
  delete data.gstin;
}
// ── END GSTIN RESOLUTION ──────────────────────────────────────

    // ── LINK TO EXISTING USER ─────────────────────────────────────
    let clientUser = null;

    try {
      const existingUser = await User.findOne({ email: data.email })
        .select("_id gstin company").lean();

      if (existingUser?._id) {
        clientUser = existingUser._id;
        console.log("ADMIN CREATE: linked clientUser:", clientUser.toString());

        // Save GSTIN to User if they don't have one yet
        if (submittedGstin && !existingUser.gstin) {
          await User.updateOne(
            { _id: existingUser._id },
            { $set: { gstin: submittedGstin, company: data.company } }
          );
          console.log("ADMIN CREATE: GSTIN saved to user:", submittedGstin);
        }
      }
    } catch (e) {
      console.log("ADMIN CREATE: user lookup skipped:", e?.message);
    }
    // ── END USER LINK ─────────────────────────────────────────────

    // ── QUOTE NUMBER ──────────────────────────────────────────────
    const { modeOfTransport, shipmentType } = data;

    if (!modeOfTransport || !shipmentType || shipmentType === "Not set") {
      return NextResponse.json(
        {
          success: false,
          error: "modeOfTransport and shipmentType are required",
        },
        { status: 400 }
      );
    }

    const quoteNo = await getNextQuoteNumber({
      mode: modeOfTransport,
      trade: shipmentType,
    });

    // ── CREATE QUOTE ──────────────────────────────────────────────
    const quote = await Quote.create({
      quoteNo,
      ...data,
      ...(clientUser ? { clientUser } : {}),
      source: "INTERNAL",
      createdBy: session.user.id,
      assignedTo: session.user.id,
      assignedToName: session.user.name,
      
      status: "pending",
      verifiedEmail: true,
      createdByAdmin: true,
    });

    console.log("ADMIN CREATE: Quote created:", quote._id);

    return NextResponse.json(
      { success: true, quoteId: quote._id, message: "Quote created successfully" },
      { status: 200 }
    );

  } catch (error) {
    console.error("ADMIN CREATE QUOTE ERROR:", error);
    return NextResponse.json(
      { success: false, error: "Server error", details: error.message },
      { status: 500 }
    );
  }
}

