"use client";
import {usePathname} from "next/navigation";
import Navbar from "./Navbar";
import Footer from "./Footer";
import LiveChat from "./LiveChat";
export default function PublicChrome({children}){
 const path=usePathname();
 if(path==="/dashboard/admin"||path?.startsWith("/dashboard/admin/"))return children;
 return <><Navbar/><main className="pt-[72px] min-h-screen">{children}</main><Footer/><LiveChat/></>;
}
