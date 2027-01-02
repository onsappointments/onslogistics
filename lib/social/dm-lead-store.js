import SocialEnquiry from "@/models/SocialEnquiry";
import SocialDmLead from "@/models/SocialDmLead";
import {dmScope,leadPipeline} from "./dm-leads.mjs";
export async function findLead(row,persist=false){
 const key=dmScope(row);
 if(!key)return null;
 const load=async()=>{const [group]=await SocialEnquiry.aggregate(leadPipeline(key,SocialDmLead.collection.name,SocialEnquiry.collection.name)).allowDiskUse(true).option({maxTimeMS:10000});return group;};
 let group=await load();
 if(!group)return null;
 if(persist&&!group.registered){
  // Concurrent requests to different legacy messages converge on the same anchor.
  try{await SocialDmLead.updateOne({_id:key},{$setOnInsert:{anchorId:group.anchor._id,conflict:!!group.conflict}},{upsert:true});}
  catch(e){if(e?.code!==11000)throw e;}
  group=await load();
 }
 if(!group||JSON.stringify(dmScope(group.anchor))!==JSON.stringify(key))return null;
 return group;
}
