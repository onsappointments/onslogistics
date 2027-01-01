"use server";

import connectDB from "@/lib/mongodb";
import Quote from "@/models/Quote";
import { canViewSocialQuote } from "@/lib/social/quoteAccess";

async function checkQuote(id) {
  const quote = await Quote.findById(id).lean();
  if (!quote || !(await canViewSocialQuote(quote))) throw new Error("Quote not found");
  return quote;
}
import { redirect } from "next/navigation";

export async function updateQuote(formData) {
  await connectDB();

  const id = formData.get("id");
  await checkQuote(id);

  const updateData = Object.fromEntries(formData);

  delete updateData.socialEnquiryId;
  delete updateData.socialBranch;
  delete updateData._id;
  delete updateData.id; // remove id from update set

  await Quote.findByIdAndUpdate(id, updateData);

  redirect(`/dashboard/admin/quotes/${id}`);
}

export async function deleteQuoteAction(id) {
  await connectDB();

  const quote = await checkQuote(id);
  if (quote.socialEnquiryId) throw new Error("Close social quotations instead of deleting them");
  await Quote.findByIdAndDelete(id);

  redirect("/dashboard/admin/quotes");
}

export async function approveQuoteAction(id) {
  await connectDB();

  await checkQuote(id);
  await Quote.findByIdAndUpdate(id, { status: "approved" });

  redirect(`/dashboard/admin/quotes/${id}`);
}

