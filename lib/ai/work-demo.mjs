// Deliberately fictional work examples. No Outlook, job or customer queries in preview.
export function workDemo(owner,now=Date.now()){
 const day=Math.floor(now/86400000)*86400000,base={branch:"LDH",profile:"outlook:ldh",accountId:"demo@example.invalid",platform:"outlook",kind:"message",ownerId:owner};
 const message=(id,thread,subject,content,offset=0)=>({...base,_id:id,conversationId:thread,subject,content,occurredAt:new Date(day+offset)});
 const rows=[
 message("000000000000000000000001","demo-customs","DEMO-001 customs query","Urgent: please resolve the customs query by today 2 pm. Kindly obtain the revised invoice and packing list. Job no. DEMO-001."),
 message("000000000000000000000002","demo-customs","RE: DEMO-001 customs query","Please provide the revised invoice by today 2 pm. Job no. DEMO-001.",60000),
 message("000000000000000000000003","demo-quote","DEMO-002 - Freight quotation","Please quote freight for one fictional container. Job no. DEMO-002."),
 message("000000000000000000000004","demo-booking","DEMO-003 - Booking","Please confirm the shipment booking and cargo cut-off by tomorrow."),
 message("000000000000000000000005","demo-payment","DEMO-004 - Invoice","Please confirm status of the outstanding payment."),
 message("000000000000000000000006","demo-docs","DEMO-005 - Documents","Please provide the packing list."),
 message("000000000000000000000007","demo-docs","RE: DEMO-005 - Documents","Please find attached the packing list.",90000),
 message("000000000000000000000008","demo-news","Fictional newsletter","Newsletter: no action needed.")
 ];
 const replies=[{...base,_id:"000000000000000000000011",conversationId:"demo-payment",mode:"email",state:"sent",content:"Please confirm the payment status and share the reference.",createdAt:new Date(day+60000)}];
 return {rows,replies};
}
