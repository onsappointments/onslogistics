"use client";
import Link from "next/link";
import {useSession} from "next-auth/react";
import {useEffect,useState} from "react";
import {Sparkles} from "lucide-react";
export default function PaLink(){
 const {data:session}=useSession(),id=session?.user?.id;
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  setReady(false);
  if(!id||session.user.role!=="admin")return;
  const c=new AbortController();
  fetch("/api/admin/ai/live?capability=true",{cache:"no-store",signal:c.signal}).then(async r=>r.ok?r:fetch("/api/admin/ai",{cache:"no-store",signal:c.signal})).then(r=>{if(r.ok&&!c.signal.aborted)setReady(true);}).catch(()=>{});
  return()=>c.abort();
 },[id,session?.user?.role]);
 if(!ready)return null;
 return <Link href="/dashboard/admin/ai" className="flex items-center gap-2 rounded-lg border border-blue-200 text-blue-800 bg-blue-50 px-3 py-2 text-sm font-semibold" title="ONS Personal Assistant"><Sparkles size={17}/> ONS PA</Link>;
}
