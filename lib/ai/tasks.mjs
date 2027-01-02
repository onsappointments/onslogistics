import {getFixture} from "./fixtures.mjs";
export const defaultProfile=()=>({tone:"professional",reminders:true});
export function buildTasks(analysis,previous,now=Date.now()){
 const mapped=new Map(previous.map(t=>[t.id,t]));
 for(const item of analysis){
  const f=getFixture(item.id);
  if(!f||f.action==="none"||item.needsReview||mapped.has(item.id))continue;
  mapped.set(f.id,{id:f.id,title:f.title,priority:f.priority,source:f.subject,state:"open",dueAt:f.hours?now+f.hours*3600000:null,remindAt:now+(f.priority==="P1"?0:7200000),version:0});
 }
 return [...mapped.values()];
}
export function updateTask(tasks,id,action,version,now=Date.now()){
 const t=tasks.find(t=>t.id===id);
 if(!t||t.version!==version||!["complete","snooze","reopen"].includes(action))return null;
 if(action==="snooze"&&t.state==="completed")return null;
 return tasks.map(x=>x!==t?x:{...x,version:x.version+1,state:action==="complete"?"completed":action==="snooze"?"snoozed":"open",remindAt:action==="snooze"?now+3600000:action==="reopen"?now:x.remindAt});
}
export function reminders(tasks,enabled,now=Date.now()){
 return enabled?tasks.filter(t=>t.state!=="completed"&&t.remindAt<=now).map(({id,title,priority})=>({id,title,priority})):[];
}
