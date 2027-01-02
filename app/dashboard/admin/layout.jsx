import AdminSidebar from "../../components/AdminSidebar.jsx";
import OutlookPanel from "./social/OutlookPanel";
export default function AdminLayout({children}){
 return <div className="flex h-dvh overflow-hidden bg-[#F5F5F7]">
   <div className="shrink-0 overflow-y-auto h-full max-w-[40vw]"><AdminSidebar/></div>
   <main className="flex-1 min-w-0 overflow-auto p-4 lg:p-6">{children}</main>
   <OutlookPanel/>
 </div>;
}
