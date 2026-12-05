import connectDB from "@/lib/mongodb";
import Quote from "@/models/Quote";
import Job from "@/models/Job";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/authOptions";
import mongoose from "mongoose";

const CLOSABLE_STATUSES = [
  "pending",
  "reviewing",
  "indicative_sent",
  "rejected",
];

export async function PATCH(req, { params }) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return Response.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return Response.json(
        { error: "Invalid quote ID" },
        { status: 400 }
      );
    }

    const body = await req.json();
    const remarks = body.remarks?.trim();

    if (!remarks || remarks.length < 5) {
      return Response.json(
        { error: "Please provide meaningful closure remarks (at least 5 characters)." },
        { status: 400 }
      );
    }

    if (remarks.length > 2000) {
      return Response.json(
        { error: "Closure remarks cannot exceed 2000 characters." },
        { status: 400 }
      );
    }

    await connectDB();

    const quote = await Quote.findById(id);

    if (!quote) {
      return Response.json(
        { error: "Quote not found" },
        { status: 404 }
      );
    }

   // Super admins can close any quote.
// Assigned salespeople can close their own quotes.
// Any salesperson can close an unassigned website quote.
const isSuperAdmin =
  session.user.adminType === "super_admin";

const isAssignedSalesperson =
  quote.assignedTo?.toString() === session.user.id;

const isUnassignedClientQuote =
  quote.source === "CLIENT" && !quote.assignedTo;

if (
  !isSuperAdmin &&
  !isAssignedSalesperson &&
  !isUnassignedClientQuote
) {
  return Response.json(
    { error: "You are not authorized to close this quote." },
    { status: 403 }
  );
}

    if (!CLOSABLE_STATUSES.includes(quote.status)) {
      return Response.json(
        {
          error: `A quote with status "${quote.status}" cannot be closed.`,
        },
        { status: 409 }
      );
    }

    // Extra protection: never close a quote already linked to a job.
    const existingJob = await Job.findOne({
      quoteId: quote._id,
    }).select("_id").lean();

    if (existingJob) {
      return Response.json(
        { error: "This quote has already been converted into a job." },
        { status: 409 }
      );
    }

    // Atomic update to prevent simultaneous closure/conversion.
    const ownershipFilter = isSuperAdmin
  ? {}
  : {
      $or: [
        { assignedTo: session.user.id },
        {
          source: "CLIENT",
          assignedTo: null,
        },
      ],
    };

    const updatedQuote = await Quote.findOneAndUpdate(
      {
        _id: quote._id,
        ...ownershipFilter,
        status: { $in: CLOSABLE_STATUSES },
      },
      {
        $set: {
          status: "closed",
          closureRemarks: remarks,
          closedBy: session.user.id,
          closedByName:
            session.user.fullName ||
            session.user.name ||
            "Sales Team",
          closedAt: new Date(),
        },
      },
      { new: true, runValidators: true }
    );

    if (!updatedQuote) {
      return Response.json(
        {
          error: "Quote status or ownership changed. Please refresh and try again.",
        },
        { status: 409 }
      );
    }

    return Response.json({
      success: true,
      message: "Quote closed successfully.",
      quote: updatedQuote,
    });

  } catch (error) {
    console.error("Close quote API error:", error);

    return Response.json(
      { error: "Failed to close quote." },
      { status: 500 }
    );
  }
}