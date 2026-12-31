"use client";

import { useMemo, useState } from "react";

const modules = [
  { id: "locations", label: "Locations", fields: [["cityName","City name"],["countryCode","Country code"],["locationType","Location type (CITY/TERMINAL)"],["UNLocationCode","UN/LOCODE"],["limit","Limit (10–100)"]] },
  { id: "vessels", label: "Vessels", fields: [["vesselNames","Vessel name"],["vesselIMONumbers","IMO number"],["carrierVesselCodes","Maersk vessel code"],["vesselFlagCodes","Flag code"]] },
  { id: "booking-offices", label: "Booking offices", fields: [["carrierCode","Carrier code (MAEU/SEAU/SEJJ/MCPU)"],["officeName","Office name"],["officeUNLocationCode","Office UN/LOCODE"]] },
  { id: "commodities", label: "Commodities", fields: [["commodityName","Commodity name"],["cargoType","Cargo type"],["commodityCode","Commodity code"],["hsCommodityCode","HS code"]] },
  { id: "deadlines", label: "Shipment deadlines", fields: [["vesselIMONumber","Vessel IMO number"],["voyage","Voyage"],["UNLocationCode","Load port UN/LOCODE"],["ISOCountryCode","ISO country code"],["portOfLoad","Port of load"]] },
  { id: "tracking-fcl", label: "FCL tracking", fields: [["carrierBookingReference","Carrier booking reference"],["transportDocumentReference","B/L reference"],["equipmentReference","Container number"]] },
  { id: "tracking-lcl", label: "LCL tracking", fields: [["documentNumber","HBL / MBL / booking number"]] },
  { id: "active-ports", label: "Schedule · active ports", fields: [["carrierCodes","Carrier codes (required: MAEU / MAEI)"],["countryCodes","Country codes (optional: ISO 2-letter codes)"]] },
  { id: "active-vessels", label: "Schedule · active vessels", fields: [] },
  { id: "point-to-point", label: "Schedule · point to point", fields: [["placeOfReceipt","Place of receipt UN/LOCODE"],["placeOfDelivery","Place of delivery UN/LOCODE"],["vesselOperatorCarrierCode","Vessel operator carrier code (optional)"],["departureStartDate","Departure start date (YYYY-MM-DD)"],["departureEndDate","Departure end date (YYYY-MM-DD)"],["maxTranshipment","Maximum transshipments"]] },
  { id: "port-schedules", label: "Schedule · port calls", fields: [["UNLocationCode","UN/LOCODE (required)"],["date","Schedule date (YYYY-MM-DD, required)"],["facilitySMDGCode","SMDG facility code (optional)"],["limit","Page size (1–10; optional)"],["cursor","Next-page cursor (optional)"]] },
  { id: "vessel-schedules", label: "Schedule · vessel calls", fields: [["vesselIMONumber","Vessel IMO number (optional)"],["vesselName","Vessel name (optional)"],["carrierServiceCode","Carrier service code (optional)"],["carrierVoyageNumber","Carrier voyage number (optional)"],["UNLocationCode","UN/LOCODE (optional)"],["facilitySMDGCode","SMDG facility code (optional)"],["vesselOperatorCarrierCode","Vessel operator carrier code (optional)"],["startDate","Start date (YYYY-MM-DD, optional)"],["endDate","End date (YYYY-MM-DD, optional)"],["responseScope","FULL_VOYAGE / MATCHED_CALLS (optional)"],["limit","Page size (1–10; optional)"],["cursor","Next-page cursor (optional)"]] },
  { id: "booking-create", label: "FCL booking · submit", fields: [] },
  { id: "lcl-booking", label: "LCL booking · submit", fields: [] },
  { id: "lcl-upload", label: "LCL document · upload", fields: [] },
  { id: "lcl-documents", label: "LCL documents · list", fields: [["bookingReference","Maersk booking reference"],["requestor","Customer SCV code"],["requestorParty","Requestor party (optional)"]] },
  { id: "lcl-document", label: "LCL document · fetch confirmation", fields: [["bookingReference","Maersk booking reference"],["requestor","Customer SCV code"],["requestorParty","Requestor party (optional)"]] },
  { id: "vgm-submit", label: "VGM · submit", fields: [["shipmentNumber","Maersk shipment number"],["containerNumber","Container number"],["customerCode","Customer code (Shipper)"],["brandCode","Brand code"],["terminalCode","Terminal code (Terminal source)"]] },
  { id: "vgm", label: "VGM · verify / retrieve", fields: [["shipmentNumber","Maersk shipment number"],["containerNumber","Container number (optional)"],["customerCode","Customer code"],["brandCode","Brand code"]] },
  { id: "booking-status", label: "FCL booking · status", fields: [["bookingReference","Carrier booking reference"]] },
  { id: "webhook-inbox", label: "Webhook inbox", fields: [["product","Product: booking-status / ocean-track-and-trace"],["status","Status: received / processed / failed"],["limit","Maximum events (1–100)"]] },
];

export default function MaerskWorkbench() {
  const [moduleId, setModuleId] = useState("locations");
  const [values, setValues] = useState({});
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [bookingPayload, setBookingPayload] = useState("{}");
  const active = useMemo(() => modules.find((m) => m.id === moduleId), [moduleId]);

  function changeModule(id) { setModuleId(id); setValues({}); setResult(null); setError(""); }

  async function run(e, overrides = {}) {
    e.preventDefault(); setLoading(true); setError(""); setResult(null);
    const requestValues = { ...values, ...overrides };
    const query = new URLSearchParams();
    Object.entries(requestValues).forEach(([key, value]) => { if (typeof value === "string" && value.trim()) query.set(key, value.trim()); });
    let endpoint = "/api/integrations/maersk/reference";
    let requestOptions = { cache: "no-store" };
    if (["booking-create","lcl-booking","lcl-upload","vgm-submit"].includes(moduleId)) {
      let parsed;
      try { parsed = JSON.parse(bookingPayload); }
      catch { setError("Booking payload must be valid JSON."); setLoading(false); return; }
      endpoint = moduleId === "booking-create" ? "/api/integrations/maersk/booking" : "/api/integrations/maersk/lcl-vgm";
      const postBody = moduleId === "booking-create" ? parsed
        : moduleId === "vgm-submit"
          ? { action: moduleId, ...Object.fromEntries(Object.entries(requestValues).filter(([key, value]) => typeof value === "string" && value.trim())), vgm: parsed }
          : { action: moduleId, ...parsed };
      requestOptions = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(postBody), cache: "no-store" };
    }
    if (["booking-create","lcl-booking","lcl-upload","vgm-submit"].includes(moduleId)) { /* POST request options were prepared above. */ }
    else if (moduleId === "webhook-inbox") { endpoint = "/api/integrations/maersk/webhook-events"; }
    else if (["lcl-documents","lcl-document","vgm"].includes(moduleId)) {
      endpoint = "/api/integrations/maersk/lcl-vgm";
      query.set("action", moduleId);
    } else if (moduleId === "booking-status") {
      endpoint = "/api/integrations/maersk/booking";
      query.set("bookingReference", requestValues.bookingReference || "");
    } else if (["active-ports","active-vessels","point-to-point","port-schedules","vessel-schedules"].includes(moduleId)) {
      endpoint = "/api/integrations/maersk/schedules";
      query.set("action", moduleId);
    } else if (moduleId === "tracking-fcl" || moduleId === "tracking-lcl") {
      endpoint = "/api/integrations/maersk/tracking";
      query.set("mode", moduleId === "tracking-fcl" ? "fcl" : "lcl");
    } else query.set("action", moduleId);
    try {
      const response = await fetch(endpoint + (["booking-create","lcl-booking","lcl-upload","vgm-submit"].includes(moduleId) ? "" : "?" + query.toString()), requestOptions);
      const raw = await response.text();
      let payload;
      try { payload = raw ? JSON.parse(raw) : {}; }
      catch { payload = { error: raw || "The server returned a non-JSON response." }; }
      if (!response.ok) {
        const details = [payload.error, payload.upstreamStatus ? `Upstream HTTP ${payload.upstreamStatus}` : null, payload.upstreamMessage, payload.requestId ? `Request ID: ${payload.requestId}` : null].filter(Boolean).join("\\n");
        throw new Error(details || `Request failed (HTTP ${response.status})`);
      }
      setResult(payload);
    } catch (err) { setError(err.message || "Request failed"); }
    finally { setLoading(false); }
  }

  return (
    <main className="min-h-screen bg-[#f5f7fa] px-4 py-8 text-slate-900 md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div><p className="text-xs font-semibold uppercase tracking-[.2em] text-blue-700">ONS Logistics · Integrations</p><h1 className="mt-2 text-3xl font-semibold tracking-tight">Maersk workbench</h1><p className="mt-2 max-w-2xl text-sm text-slate-600">Standalone API testing environment. It does not read or modify ERP jobs.</p></div>
          <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">Stage / Production by server config</span>
        </div>
        <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
          <aside className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider text-slate-400">API products</p>
            {modules.map((m) => <button key={m.id} onClick={() => changeModule(m.id)} className={`mb-1 w-full rounded-xl px-3 py-3 text-left text-sm font-medium transition ${moduleId === m.id ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"}`}>{m.label}</button>)}
          </aside>
          <section className="min-w-0 space-y-5">
            <form onSubmit={run} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
              <div className="mb-5"><h2 className="text-lg font-semibold">{active.label}</h2><p className="mt-1 text-sm text-slate-500">Enter the fields required by the selected Maersk API specification.</p>{moduleId === "active-vessels" && <p className="mt-2 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">This DCSA operation has no query parameters. Run the request without filters.</p>}</div>
              {["booking-create","lcl-booking","lcl-upload","vgm-submit"].includes(moduleId) ? <label className="block text-sm font-medium text-slate-700">{moduleId === "booking-create" ? "DCSA Ocean Booking v2 JSON payload" : moduleId === "lcl-booking" ? "Complete Maersk LCL BookingRequest JSON payload" : moduleId === "lcl-upload" ? "Complete LCL BookingDocumentRequest JSON payload" : "VGMSubmissionRequest JSON payload"}<textarea value={bookingPayload} onChange={(e) => setBookingPayload(e.target.value)} rows={18} spellCheck={false} className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-950 p-4 font-mono text-xs leading-5 text-emerald-100" /><span className="mt-2 block text-xs font-normal text-slate-500">Provide a complete payload matching the Maersk OpenAPI schema. LCL booking acknowledgement and VGM submission are asynchronous; acceptance is not final confirmation.</span></label> : <div className="grid gap-4 sm:grid-cols-2">
                {active.fields.map(([key,label]) => <label key={key} className="block text-sm font-medium text-slate-700">{label}<input value={values[key] || ""} onChange={(e) => setValues((v) => ({...v,[key]:e.target.value}))} placeholder={key} className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100" /></label>)}
              </div>}
              <div className="mt-6 flex items-center gap-3"><button disabled={loading} className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60">{loading ? "Requesting…" : "Run API request"}</button><button type="button" onClick={() => {setValues({});setResult(null);setError("");}} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700">Clear</button></div>
              {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            </form>
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 className="font-semibold">Response</h2><p className="text-xs text-slate-500">Upstream response and safe diagnostics · credentials are never returned</p>{result?.environment && <p className="mt-1 text-xs text-slate-500">Environment: {result.environment} · Endpoint: {result.endpoint}</p>}</div>{result && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Success · HTTP {result.diagnostics?.upstreamStatus ?? "—"}</span>}</div>
              <pre className="max-h-[560px] min-h-40 overflow-auto bg-slate-950 p-5 text-xs leading-6 text-emerald-100">{result ? JSON.stringify(result,null,2) : "Run an API request to inspect the response here."}</pre>{result?.nextPageCursor && ["port-schedules","vessel-schedules"].includes(moduleId) && <div className="border-t border-slate-200 p-4"><button type="button" disabled={loading} onClick={() => run({ preventDefault() {} }, { cursor: result.nextPageCursor })} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">Load next page</button><p className="mt-2 text-xs text-slate-500">Uses Maersk's Next-Page-Cursor while preserving the current filters.</p></div>}
            </section>
          </section>
        </div>
      </div>
    </main>
  );
}
