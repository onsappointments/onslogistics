
import connectDB from "@/lib/mongodb";
import Quote from "@/models/Quote";
import User from "@/models/User";
import OutlookMailboxGrant from "@/models/OutlookMailboxGrant";
import { allowedMailboxes } from "@/lib/social/outlook.mjs";
import { branchesFor } from "@/lib/social/core.mjs";
import TechnicalQuote from "@/models/TechnicalQuote";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";

export async function GET(req) {
  try {
    await connectDB();

    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return Response.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const userId = session.user.id;
    const actor = await User.findById(userId).select("role adminType permissions").lean();
    if (actor?.role !== "admin") return Response.json({error:"Unauthorized"},{status:403});

    const { searchParams } = new URL(req.url);

    const filter = searchParams.get("filter");
    const statusFilter = searchParams.get("status") || "open";

    // Default to CLIENT so the existing Requested Quotes page
    // continues to work without requiring an immediate frontend change.
    const source = searchParams.get("source") || "CLIENT";

    if (!["CLIENT", "INTERNAL"].includes(source)) {
      return Response.json(
        { error: "Invalid quote source." },
        { status: 400 }
      );
    }

    if (!["open", "closed"].includes(statusFilter)) {
      return Response.json(
        { error: "Invalid status filter." },
        { status: 400 }
      );
    }

    const quoteStatus =
      statusFilter === "closed" ? "closed" : "pending";

    // Date filtering
    const timeFilter = {};
    const now = Date.now();

    if (filter === "24h") {
      timeFilter.createdAt = {
        $gte: new Date(now - 24 * 60 * 60 * 1000),
      };
    } else if (filter === "48h") {
      timeFilter.createdAt = {
        $gte: new Date(now - 48 * 60 * 60 * 1000),
      };
    } else if (filter === "7d") {
      timeFilter.createdAt = {
        $gte: new Date(now - 7 * 24 * 60 * 60 * 1000),
      };
    }

    // Exclude quotes that already have a technical quote
    // sent to the client or approved by the client.
    const blockedTechQuotes = await TechnicalQuote.find({
      status: {
        $in: ["sent_to_client", "client_approved"],
      },
    }).select("clientQuoteId");

    const blockedQuoteIds = blockedTechQuotes
      .map((tq) => tq.clientQuoteId)
      .filter(Boolean);

    // Base query: selected quote source and status.
    const query = {
      ...timeFilter,
      source,
      status: quoteStatus,
    };

    // Super admins can see all quotes belonging to this source.
    const isSuperAdmin =
      actor.adminType === "super_admin";

    if (!isSuperAdmin) {
      if (source === "CLIENT") {
        // Salespeople can see:
        // 1. Client quotes assigned to them.
        // 2. Unassigned website requests.
        query.$or = [
          { assignedTo: userId },
          {
            assignedTo: null,
          },
        ];
      } else {
        // Internal quotes are visible only to their assigned salesperson.
        query.assignedTo = userId;
      }
    }

    // Preserve the existing technical-quote exclusion for open quotes.
    if (statusFilter !== "closed") {
      query._id = {
        $nin: blockedQuoteIds,
      };
    }

    const mailGrants=isSuperAdmin?[]:await OutlookMailboxGrant.find({userId:actor._id,read:true}).lean();
    const mailScopes=allowedMailboxes({user:actor,mailGrants}).map(m=>({socialPlatform:"outlook",socialMailbox:m.address,socialBranch:m.branch}));
    query.$and = [...(query.$and||[]),{ $or: [{socialEnquiryId:{$exists:false}},{socialPlatform:{$ne:"outlook"},socialBranch:{$in:branchesFor(actor)}},...mailScopes] }];
    const quotes = await Quote.find(query)
      .select("_id firstName lastName company email createdAt status")
      .sort({ createdAt: -1 })
      .lean();

    return Response.json(quotes);
  } catch (error) {
    console.error("ADMIN QUOTES FETCH ERROR:", error);

    return Response.json(
      { error: "Failed to fetch quotes." },
      { status: 500 }
    );
  }
}

