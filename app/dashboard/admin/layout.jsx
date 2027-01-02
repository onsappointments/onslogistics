"use client";
import {useState} from "react";
import {PanelLeftClose,PanelLeftOpen} from "lucide-react";
import AdminSidebar from "../../components/AdminSidebar.jsx";
import OutlookPanel from "./social/OutlookPanel";
export default function AdminLayout({children}){
 const [collapsed,setCollapsed]=useState(false);
 return <div className="flex h-dvh overflow-hidden bg-[#F5F5F7]">
   <div className={"shrink-0 flex flex-col h-full border-r bg-white "+(collapsed?"w-12":"w-64 max-w-[40vw]")}>
    <div className="flex justify-end p-1 border-b"><button type="button" title={collapsed?"Expand navigation":"Collapse navigation"} aria-label={collapsed?"Expand navigation":"Collapse navigation"} aria-expanded={!collapsed} className="text-blue-700 rounded p-2 hover:bg-blue-50" onClick={()=>setCollapsed(v=>!v)}>{collapsed?<PanelLeftOpen size={20}/>:<PanelLeftClose size={20}/>}</button></div>
    <div className={collapsed?"hidden":"overflow-y-auto min-h-0 flex-1"}><AdminSidebar/></div>
   </div>
   <main className="flex-1 min-w-0 overflow-auto p-4 lg:p-6">{children}</main>
   <OutlookPanel/>
 </div>;
}
