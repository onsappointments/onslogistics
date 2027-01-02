// Fictitious records only; preview never reads actual ERP collections.
export function erpDemo(user,now=Date.now()){
 const at=new Date(Math.floor(now/86400000)*86400000-3*86400000),fresh=new Date(Math.floor(now/86400000)*86400000),id=n=>n.toString(16).padStart(24,"0"),base={assignedTo:user._id,createdBy:user._id,createdAt:at,updatedAt:at};
 const jobs=[
  {...base,_id:id(101),jobId:"DEMO-001",company:"Sample Importer",status:"active",shipmentType:"import",stage:"Documentation",currentStage:2,documents:[{_id:id(501),name:"Revised Invoice",confirmed:false},{_id:id(502),name:"Packing List",confirmed:false,uploadedAt:fresh},{_id:id(503),name:"KYC",confirmed:true}],containers:[{containerNumber:"DEMO1234567",events:[{status:"Booking documents received",createdAt:at}]}]},
  {...base,_id:id(102),jobId:"DEMO-003",company:"Sample Exporter",status:"new",shipmentType:"export",stage:"New Job",documents:[]}
 ];
 const quotes=[
  {...base,_id:id(201),quoteNo:"DEMO-Q-002",company:"Sample Freight Customer",source:"CLIENT",status:"pending",shipmentType:"import"},
  {...base,_id:id(202),quoteNo:"DEMO-Q-003",company:"Sample Manufacturer",source:"INTERNAL",status:"pending",shipmentType:"export",technical:{_id:id(302),status:"draft",createdAt:at,updatedAt:fresh}},
  {...base,_id:id(203),quoteNo:"DEMO-Q-004",company:"Sample Retailer",source:"INTERNAL",status:"pending",shipmentType:"import",technical:{_id:id(303),status:"sent_to_client",createdAt:at,updatedAt:at,grandTotalINR:1,quoteValidity:{type:"DATE",validTill:new Date(Math.floor(now/86400000)*86400000+86400000)}}},
  {...base,_id:id(204),quoteNo:"DEMO-Q-005",company:"Sample Trading Company",source:"CLIENT",status:"pending",shipmentType:"export",technical:{_id:id(304),status:"client_approved",createdAt:at,updatedAt:fresh,grandTotalINR:1}}
 ];
 return {jobs,quotes,linkedQuoteIds:new Set(),partial:false};
}
