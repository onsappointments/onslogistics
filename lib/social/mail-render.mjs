import {parseDocument} from "htmlparser2";
import postcss from "postcss";
import {safeMailLink,linkText} from "../mailLinkText.mjs";
export const MAX_HTML=400000;
const MAX_OUTPUT=1400000;
const tags=new Set("a abbr b blockquote br caption center cite code col colgroup dd del div dl dt em font h1 h2 h3 h4 h5 h6 hr i img ins li ol p pre s small span strike strong sub sup table tbody td tfoot th thead tr u ul wbr".split(" "));
const voids=new Set(["br","hr","img","col","wbr"]);
const discard=new Set("script iframe frame frameset object embed applet svg math canvas video audio source track form input textarea button select option link meta base noscript template title".split(" "));
const props=new Set(("color background background-color background-position background-repeat background-size font font-family font-size font-style font-weight font-variant line-height letter-spacing word-spacing text-align text-decoration text-decoration-color text-transform text-indent text-shadow vertical-align white-space word-break word-wrap overflow-wrap width min-width max-width height min-height max-height display box-sizing float clear overflow overflow-x overflow-y border border-top border-right border-bottom border-left border-width border-style border-color border-radius border-top-left-radius border-top-right-radius border-bottom-left-radius border-bottom-right-radius border-collapse border-spacing table-layout list-style list-style-type list-style-position margin margin-top margin-right margin-bottom margin-left padding padding-top padding-right padding-bottom padding-left opacity direction unicode-bidi").split(" "));
const e=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const cleanVal=v=>typeof v==="string"&&v.length<=600&&!/[\\<>@\u0000-\u001f]/.test(v)&&!/(?:url\s*\(|expression\s*\(|javascript\s*:|data\s*:|image-set\s*\(|-moz-binding|behavior\s*:)/i.test(v)&&!v.includes("/*");
function declarations(nodes=[]){
 return nodes.filter(n=>n.type==="decl"&&props.has(n.prop.toLowerCase())&&cleanVal(n.value)).map(n=>n.prop.toLowerCase()+":"+n.value+(n.important?" !important":"")).join(";");
}
function inlineCss(value){
 if(!value||value.length>6000)return "";
 try{const root=postcss.parse("x{"+value+"}");if(root.nodes.length!==1||root.first.type!=="rule")return "";return declarations(root.first.nodes);}catch{return "";}
}
function styleSheet(value){
 if(!value||value.length>60000)return "";
 try{
  const root=postcss.parse(value);
  function rules(nodes,depth=0){
   if(depth>2)return "";
   return nodes.slice(0,500).map(n=>{
    if(n.type==="rule"&&n.selector.length<=500&&!/[<@\\\u0000-\u001f]/.test(n.selector)){
     const d=declarations(n.nodes);return d?n.selector+"{"+d+"}":"";
    }
    if(n.type==="atrule"&&n.name.toLowerCase()==="media"&&/^[a-z0-9\s():.,-]{1,200}$/i.test(n.params))return "@media "+n.params+"{"+rules(n.nodes||[],depth+1)+"}";
    return "";
   }).join("");
  }
  return rules(root.nodes);
 }catch{return "";}
}
const dataRe=/^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/i;
export function validImageData(src){return typeof src==="string"&&src.length<=350000&&dataRe.test(src);}
export function cidKey(src){
 if(typeof src!=="string"||!/^cid:/i.test(src))return "";
 try{return decodeURIComponent(src.slice(4)).replace(/^<|>$/g,"").slice(0,500).toLowerCase();}catch{return "";}
}
export function collectInlineCids(html){
 if(typeof html!=="string"||html.length>MAX_HTML)return [];
 const root=parseDocument(html),ids=new Set(),stack=[root];let count=0;
 while(stack.length&&count++<12000){const n=stack.pop();if(n.name==="img"){const key=cidKey(n.attribs?.src);if(key)ids.add(key);}if(n.children&&n.children.length)for(const child of n.children)stack.push(child);}
 return [...ids].slice(0,10);
}
const renderLinks=value=>linkText(value).map(p=>p.url?'<a href="'+e(p.url)+'" target="_blank" rel="noopener noreferrer" title="'+e(p.url)+'">'+e(p.text)+'</a>':e(p.text)).join("");
export function sanitizeMailHtml(html,images={}){
 if(typeof html!=="string"||html.length>MAX_HTML)return {html:"",blockedImages:0,limited:true};
 const root=parseDocument(html),styles=[];let blockedImages=0,count=0,limited=false,dataSize=0;
 function walk(node,depth=0,inAnchor=false){
  if(++count>12000||depth>60){limited=true;return "";}
  if(node.type==="text")return inAnchor?e(node.data):renderLinks(node.data);
  const name=node.name?.toLowerCase();
  if(node.type==="comment"||node.type==="directive"||discard.has(name))return "";
  if(name==="style"){const css=styleSheet(node.children?.map(n=>n.data||"").join(""));if(css&&styles.length<20)styles.push(css);return "";}
  if(!name||name==="html"||name==="head")return (node.children||[]).map(n=>walk(n,depth+1,inAnchor||name==="a")).join("");
  const children=()=> (node.children||[]).map(n=>walk(n,depth+1,inAnchor||name==="a")).join("");
  if(!tags.has(name)&&name!=="body")return children();
  const a=node.attribs||{},attributes=[];
  const set=(k,v)=>attributes.push(k+'="'+e(v)+'"');
  const style=inlineCss(a.style);if(style)set("style",style);
  for(const k of ["class","id","title","dir","lang","align","valign","bgcolor","color","face","size","width","height","border","cellpadding","cellspacing","colspan","rowspan","span"]){
   if(k==="title"&&name==="a")continue;const v=a[k];if(typeof v!=="string"||v.length>200||/[<>\u0000-\u001f]/.test(v))continue;
   if(["width","height","border","cellpadding","cellspacing","colspan","rowspan","span","size"].includes(k)&&!/^\d{1,4}(?:%|px)?$/.test(v))continue;
   set(k,v);
  }
  if(name==="a"){const href=safeMailLink(a.href);if(href){set("href",href);set("target","_blank");set("rel","noopener noreferrer");set("title",href);}}
  if(name==="img"){
   const cid=cidKey(a.src),src=cid&&Object.hasOwn(images,cid)?images[cid]:a.src;
   if(!validImageData(src)||dataSize+src.length>500000){blockedImages++;return '<span class="ons-image-placeholder">[Image not loaded'+(a.alt?": "+e(a.alt.slice(0,200)):"")+']</span>';}
   dataSize+=src.length;set("src",src);set("alt",String(a.alt||"").slice(0,200));
  }
  const tag=name==="body"?"div":name;
  return "<"+tag+(attributes.length?" "+attributes.join(" "):"")+">"+(voids.has(tag)?"":children()+"</"+tag+">");
 }
 const markup=walk(root);
 const result=(styles.length?"<style>"+styles.join("\n").replace(/</g,"\\3c ")+"</style>":"")+markup;
 if(result.length>MAX_OUTPUT)return {html:"",blockedImages,limited:true};
 return {html:result,blockedImages,limited};
}
export function plainMailHtml(text){
 return '<div class="ons-plain">'+renderLinks(String(text||"").slice(0,MAX_HTML))+"</div>";
}
