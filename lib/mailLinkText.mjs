export function safeMailLink(value){
 if(typeof value!=="string"||value.length>4000||/[\u0000-\u0020\u007f]/.test(value))return null;
 try{const u=new URL(value);if(["http:","https:"].includes(u.protocol)&&u.hostname&&!u.username&&!u.password)return u.href;if(u.protocol==="mailto:"&&u.pathname&&!/[\r\n]/.test(decodeURIComponent(u.pathname)))return u.href;}catch{}
 return null;
}
export function linkText(value){
 const text=String(value||"");const parts=[];let start=0;
 for(const m of text.matchAll(/https?:\/\/[^\s<>"']+/gi)){
  const raw=m[0].replace(/[.,;:!?\])]+$/,""),url=safeMailLink(raw);
  if(!url)continue;
  if(m.index>start)parts.push({text:text.slice(start,m.index)});
  parts.push({text:raw,url});start=m.index+raw.length;
 }
 if(start<text.length)parts.push({text:text.slice(start)});
 return parts;
}
