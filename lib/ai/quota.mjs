import {pacificDay} from "./config.mjs";
// Single shared CAS document; no secondary index or transaction needed.
// Reserve conservatively; never refund after a timeout or unknown outcome.
export function nextReservation(row,config,user,now,estimate){
 const day=pacificDay(now),current=row?.day===day?row:{count:0,day};
 const recent=(row?.recent||[]).filter(e=>Number.isSafeInteger(e.at)&&e.at>now-60000&&e.at<=now+60000);
 if((current.count||0)>=config.rpd||recent.length>=config.rpm||recent.reduce((n,e)=>n+e.estimate,0)+estimate>config.tpm||recent.filter(e=>e.user===user).length>=3)return null;
 return {day,count:(current.count||0)+1,recent:[...recent,{at:now,estimate,user}],version:(row?.version||0)+1};
}
export async function reserveQuota(collection,config,user,estimate,now=Date.now()){
 const _id="gemini-pilot-v1";
 for(let i=0;i<12;i++){
  const row=await collection.findOne({_id});
  const next=nextReservation(row,config,user,now,estimate);
  if(!next)return false;
  if(!row){try{await collection.insertOne({_id,...next});return true;}catch(e){if(e?.code===11000)continue;throw e;}}
  const result=await collection.updateOne({_id,version:row.version},{$set:next});
  if(result.modifiedCount===1)return true;
 }
 return false;
}
