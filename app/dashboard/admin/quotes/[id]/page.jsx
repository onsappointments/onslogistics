import connectDB from "@/lib/mongodb";
import { canViewSocialQuote } from "@/lib/social/quoteAccess";
import Quote from "@/models/Quote";
import TechnicalQuote from "@/models/TechnicalQuote";
import QuoteActions from "./QuoteActions";
import Link from "next/link";
import TechnicalQuoteView from "./TechnicalQuoteView";
import mongoose from "mongoose";
import ShipmentTypeSelector from "./ShipmentTypeSelector";
import {getCountryName , getStateName} from "@/lib/locationHelper";
import ShipmentAssignmentSelector from "./ShipmentAssignmentSelector";
import CloseQuoteButton from "./CloseQuoteButton";

export default async function QuoteDetails({ params }) {
  const { id } = await params;

  await connectDB();

  const quote = await Quote.findById(id).lean();
  if (!quote || !(await canViewSocialQuote(quote))) return <div className="p-10">Quote not found</div>;

  // ✅ FIX 1: correct field name
  const technicalQuote = await TechnicalQuote.findOne({
    clientQuoteId: new mongoose.Types.ObjectId(id),
  }).lean();

if(technicalQuote) {
      technicalQuote.lineItems = (technicalQuote?.lineItems || []).filter(
  (item) => item.rate > 0
);
}



  if (!quote) return <div className="p-10">Quote not found</div>;

  const canEditTechnicalQuote =
    !technicalQuote ||
    technicalQuote.status === "draft" ||
    technicalQuote.status === "client_rejected";



  return (
    <div className="p-10 max-w-5xl mx-auto">
{quote.shipmentType === "Cross Trade" && (
  <div className="mb-6 p-5 bg-yellow-50 border-l-4 border-yellow-400 rounded-lg shadow-sm">
    <div className="flex items-center gap-3">
      <svg
        className="w-6 h-6 text-yellow-600 flex-shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 9v3m0 4h.01M10.29 3.86l-7.18 12.42A2 2 0 0 0 5 20h14a2 2 0 0 0 1.89-3.72L13.71 3.86a2 2 0 0 0-3.42 0z"
        />
      </svg>

      <div>
        <p className="text-yellow-800 font-semibold text-lg">
          Shipment Type Not Selected
        </p>
        <p className="text-yellow-700 text-sm mt-1">
          This quote cannot be processed until a valid <strong>Shipment Type</strong> is selected.
          Please update the quote to continue.
        </p>
      </div>

      <ShipmentAssignmentSelector
        id={quote._id.toString()}
      />
    </div>
  </div>
)}

      
      {/* HEADER */}
      <div className="flex justify-between items-start mb-6">
       <div>
         <h1 className="text-3xl font-semibold">Quote Details</h1>

         {quote.quoteNo && (
           <p className="mt-1 text-sm text-gray-600">
             <span className="font-medium text-gray-800">
               Quotation No:
             </span>{" "}
             <span className="font-mono text-blue-700">
               {quote.quoteNo}
             </span>{" "}
              <span className="font-medium text-gray-800">
               Source: 
             </span>{" "}
             <span className="font-mono text-blue-700">
               {quote.source}
             </span>{" "}
             {quote.socialEnquiryId && <span className="font-medium text-blue-800 mr-2">Social enquiry · {quote.socialBranch === "DEL" ? "Delhi NCR" : "Ludhiana / Main"} · {quote.howDidYouKnowUs}</span>}
              <span className="font-medium text-gray-800">
               Sales Person : 
             </span>{" "}
             <span className="font-mono text-blue-700">
               {quote.assignedToName}
             </span>
           </p>
          )}
       </div>
        {/* Edit Client Quote */}
    <Link
      href={`/dashboard/admin/quotes/${quote._id}/edit`}
      className="rounded-lg px-6 py-3 bg-gray-800 text-white font-medium hover:bg-gray-900 transition"
    >
      Edit Quote
    </Link>


        {/* ✅ FIX 2: show button only when editable */}
         { quote.shipmentType !== "Not set" && canEditTechnicalQuote && (
          <Link
            href={`/dashboard/admin/quotes/${quote._id}/technical`}
            className={`rounded-lg px-6 py-3 text-white font-medium transition ${
              technicalQuote
                ? "bg-green-600 hover:bg-green-700"
                : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {technicalQuote
              ? "Edit Technical Quote"
              : "Create Technical Quote"}
          </Link>
        )}
      </div>



      {/* PERSONAL INFO */}
      <Section title="Personal Information">
        <Field label="First Name" value={quote.firstName} />
        <Field label="Last Name" value={quote.lastName} />
        <Field label="Company" value={quote.company} />
        <Field label="Email" value={quote.email} />
        <Field
          label="Phone"
          value={`${quote.phoneCountryCode || ""} ${quote.phone}`}
        />
        <Field label="WhatsApp Number" value={quote.whatsappNumber} />
        <Field label="Your Website" value={quote.yourWebsite} />
        <Field label="Customer Type" value={quote.customerType} />
        <Field label="Preferred Contact Method" value={quote.preferredContactMethod} />
        <Field label="Best Time to Call" value={quote.bestTimeToCall} />
        <Field label="Best Time to Email" value={quote.bestTimeToEmail} />
        <Field label="How Did You Know Us" value={quote.howDidYouKnowUs} />
      </Section>

      {/* LOCATION */}
      <Section title="Location Details">
        <Field label="From Country" value={`${getCountryName(quote.fromCountry)}`} />
        <Field label="To Country" value={`${getCountryName(quote.toCountry)}`} />
        <Field label="From State" value={getStateName(quote.fromCountry, quote.fromState)} />
        <Field label="To State" value={getStateName(quote.toCountry, quote.toState)} />
        <Field label="From City" value={quote.fromCity} />
        <Field label="To City" value={quote.toCity} />
        <Field label="From Postal" value={quote.fromPostal} />
        <Field label="To Postal" value={quote.toPostal} />
        <Field label="From Location Type" value={quote.fromLocationType} />
        <Field label="To Location Type" value={quote.toLocationType} />
        {quote.fromLocationType === "ICD" && (
          <Field label="From ICD" value={quote.fromICD} />
        )}
        {quote.toLocationType === "ICD" && (
          <Field label="To ICD" value={quote.toICD} />
        )}
      </Section>

      {/* SHIPMENT */}
      <Section title="Shipment Details">
        <Field label="Item" value={quote.item} />
        <Field label="Shipment Type" value={quote.shipmentType} />
        <Field label="Mode of Transport" value={quote.modeOfTransport} />
        <Field label="Mode of Shipment" value={quote.modeOfShipment} />
        <Field label="Container Type" value={quote.containerType} />
        <Field label="Freight Terms" value={quote.freightTerms} />
        <Field label="Estimated Shipping Date" value={quote.estimatedShippingDate} />
        <Field label="Goods Purpose" value={quote.goodsPurpose} />
        <Field 
          label="Value of Goods" 
          value={quote.valueOfGoods ? `${quote.valueOfGoods} ${quote.currency || 'INR'}` : null} 
        />
        <Field label="Dimensions" value={quote.dimensions} />
        <Field label="Pieces" value={quote.pieces} />
        <Field 
          label="Total Weight" 
          value={quote.totalWeight ? `${quote.totalWeight} ${quote.weightMeasure || 'Kgs'}` : null} 
        />
        <Field label="IMO Code" value={quote.imoCode} />
        <Field label="Nature of Goods" value={quote.natureOfGoods} />
        <Field label="Temperature" value={quote.temperature} />
      </Section>

      {/* MESSAGE */}
      <Section title="Message">
        <div className="col-span-2">
          <p className="text-gray-700 whitespace-pre-line">
            {quote.message || "—"}
          </p>
        </div>
      </Section>

      {/* SYSTEM */}
      <Section title="System Info">
        <Field label="Reference No" value={quote.referenceNo} />
        <Field label="Status" value={quote.status} />
        <Field
          label="Submitted"
          value={new Date(quote.createdAt).toLocaleString()}
        />
        <Field
          label="Last Updated"
          value={new Date(quote.updatedAt).toLocaleString()}
        />
      </Section>

      {/* QUOTE CLOSURE DETAILS */}

{quote.status === "closed" && (
  <div className="bg-red-50 border border-red-200 rounded-xl p-6 mt-6 mb-8">

    <div className="flex items-center gap-2 mb-4">
      <h2 className="text-xl font-semibold text-red-800">
        Quote Closed
      </h2>

      <span className="px-3 py-1 rounded-full bg-red-100 text-red-700 text-xs font-semibold">
        CLOSED
      </span>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">

      <div>
        <p className="text-sm text-gray-500">
          Closed By
        </p>
        <p className="font-medium text-gray-900">
          {quote.closedByName || "—"}
        </p>
      </div>

      <div>
        <p className="text-sm text-gray-500">
          Closed At
        </p>
        <p className="font-medium text-gray-900">
          {quote.closedAt
            ? new Date(quote.closedAt).toLocaleString()
            : "—"}
        </p>
      </div>

    </div>

    <div>
      <p className="text-sm font-medium text-gray-600 mb-2">
        Closure Remarks
      </p>

      <div className="bg-white border border-red-100 rounded-lg p-4">
        <p className="text-gray-800 whitespace-pre-line">
          {quote.closureRemarks || "No remarks available"}
        </p>
      </div>
    </div>

  </div>
)}

        {/* CLIENT REJECTION REMARKS */}
{technicalQuote?.status === "client_rejected" && technicalQuote?.clientRemarks && (
  <div className="bg-red-50 border border-red-300 p-5 rounded-xl mb-8">
    {console.log("Client Rejection Remarks:", technicalQuote.clientRemarks)}
    <h2 className="text-xl font-semibold text-red-800 mb-3">
      Client Rejection Remarks
    </h2>

    <p className="text-red-700 whitespace-pre-line leading-relaxed">
      {technicalQuote.clientRemarks}
    </p>

  </div>
)}

      {/* ✅ FIX 3: draft/final view now works */}
      <TechnicalQuoteView technicalQuote={technicalQuote} />

 {/* ACTIONS */}
<div className="flex flex-wrap items-center gap-3 mt-8">
  <QuoteActions id={quote._id.toString()} />

  {["pending", "reviewing", "indicative_sent", "rejected"].includes(
    quote.status
  ) && (
    <CloseQuoteButton
      id={quote._id.toString()}
      status={quote.status}
    />
  )}
</div>
    </div>
  );
}

/* ---------- UI HELPERS ---------- */

function Section({ title, children }) {
  return (
    <div className="bg-white rounded-xl shadow p-6 mb-8">
      <h2 className="text-xl font-semibold mb-4">{title}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {children}
      </div>
    </div>
  );
}

function Field({ label, value }) {
  if (!value || value === "" || value === "—") return null;
  return (
    <div className="text-gray-700">
      <span className="font-medium">{label}: </span>
      {value}
    </div>
  );
}

