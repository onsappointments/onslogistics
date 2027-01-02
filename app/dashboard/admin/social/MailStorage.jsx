"use client";
import {useEffect,useState} from "react";
const mib=n=>n==null?"Unavailable":(n/1048576).toLocaleString("en-IN",{maximumFractionDigits:2})+" MiB";
const count=n=>n==null?"Unavailable":n.toLocaleString("en-IN");
export default function MailStorage(){
 const [data,setData]=useState(null),[error,setError]=useState(""),[refresh,setRefresh]=useState(0);
 useEffect(()=>{const c=new AbortController();setError("");setData(null);fetch("/api/admin/social/outlook/storage",{cache:"no-store",signal:c.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);if(!c.signal.aborted)setData(d);}).catch(e=>{if(!c.signal.aborted)setError(e.message);});return()=>c.abort();},[refresh]);
 const r=data?.report,d=r?.database;
 return <section className="space-y-3">
  <div className="flex items-center justify-between"><h3 className="font-semibold">Database usage</h3><button className="text-blue-700 text-sm" onClick={()=>setRefresh(v=>v+1)}>Refresh</button></div>
  {error?<p role="alert" className="text-red-800 text-sm">{error}</p>:!r?<p className="text-sm text-slate-500">Measuring storage…</p>:<>
   <div className="rounded-lg border p-3 space-y-2"><p className="text-xs text-slate-600">Database data + indexes (logical)</p><p className="text-xl font-semibold">{mib(d.logicalBytes)}</p>
   {d.percent!=null?<><progress value={Math.min(100,d.percent)} max={100} className="w-full"/><p className={"text-sm "+(d.level==="critical"?"text-red-700":d.level==="warning"?"text-amber-700":"text-slate-600")}>{d.percent}% of configured {r.policy.budgetMiB} MiB budget</p></>:<p className="text-xs text-slate-500">No usage budget configured, or database stats unavailable.</p>}
   <dl className="text-xs grid grid-cols-2 gap-2"><dt>Data</dt><dd>{mib(d.dataBytes)}</dd><dt>Indexes</dt><dd>{mib(d.indexBytes)}</dd><dt>Allocated data storage</dt><dd>{mib(d.storageBytes)}</dd></dl><p className="text-xs text-slate-500">Database only; not total Atlas cluster usage or billing.</p></div>
   <div className="border rounded-lg p-3 text-sm space-y-2"><h4 className="font-medium">Outlook records</h4><dl className="grid grid-cols-2 gap-2"><dt>Incoming emails</dt><dd>{count(r.outlook.inbound)}</dd><dt>Compacted previews</dt><dd>{count(r.outlook.compacted)}</dd><dt>Potential candidates</dt><dd>{count(r.outlook.eligible)}</dd><dt>Outlook inbound data</dt><dd>{mib(r.outlook.inboundBytes)}</dd><dt>Outlook outbound data</dt><dd>{mib(r.outlook.replyBytes)}</dd><dt>Shared CRM enquiries</dt><dd>{mib(r.socialCollections.enquiries?.dataBytes)}</dd><dt>Shared CRM replies</dt><dd>{mib(r.socialCollections.replies?.dataBytes)}</dd></dl><p className="text-xs text-slate-600">Retention: {r.policy.enabled?"Enabled":"Disabled"} · {r.policy.days} days. Active assignments, quotations and send records are preserved.</p></div>
   <div className="border rounded-lg p-3"><h4 className="font-medium text-sm">Daily measurements</h4>{data.history.length?<table className="w-full text-xs mt-2 text-left"><thead><tr><th>Date (UTC)</th><th>Data + indexes</th><th>Compacted</th></tr></thead><tbody>{data.history.map(h=><tr key={h.day} className="border-t"><td className="py-1">{h.day}</td><td>{mib(h.database.logicalBytes)}</td><td>{count(h.retention?.compacted)}</td></tr>)}</tbody></table>:<p className="text-xs text-slate-500 mt-2">Daily measurements appear after the scheduled job runs.</p>}</div>
  </>}
 </section>;
}
