import { PROFILES, normalizeComment } from "./core.mjs";
import { storeEnquiry } from "./store";
async function read(path, params) {
  const key = process.env.UPLOAD_POST_API_KEY;
  if (!key) throw new Error("Upload-Post API not configured");
  const url = new URL("https://api.upload-post.com/api/uploadposts/" + path);
  for (const [k,v] of Object.entries(params)) url.searchParams.set(k,String(v));
  const response = await fetch(url,{headers:{Authorization:"Apikey " + key},cache:"no-store",signal:AbortSignal.timeout(5000)});
  if (!response.ok) throw new Error("Provider response " + response.status);
  const result = await response.json();
  if (result.success === false) throw new Error("Provider rejected request");
  return result;
}
export async function syncFacebookComments() {
  // Deliberately bounded polling. API history includes posts published via Upload-Post only.
  const results = [];
  for (const profile of Object.keys(PROFILES)) {
    const report = {profile, posts:0, imported:0, truncated:false, failed:0};
    try {
      const history = await read("history",{profile_username:profile,platform:"facebook",status:"success",limit:10,page:1});
      if (!Array.isArray(history.history)) throw new Error("Unexpected history response");
      const posts = [...new Set(history.history.filter(p=>p.success && p.profile_username===profile && p.platform==="facebook" && typeof p.platform_post_id==="string" && p.platform_post_id.startsWith(PROFILES[profile].facebook+"_")).map(p=>p.platform_post_id))].slice(0,10);
      report.truncated = Number(history.total || 0) > 10;
      for (const post of posts) {
        try {
          let after;
          for (let page=0;page<2;page++) {
            const body=await read("comments",{platform:"facebook",user:profile,post_id:post,limit:50,...(after?{after}:{})});
            if(!Array.isArray(body.comments)) throw new Error("Unexpected comments response");
            for (const comment of body.comments) {
              const event=normalizeComment(profile,post,comment);
              if(event && await storeEnquiry({...event,createdAt:new Date(),updatedAt:new Date()})) report.imported++;
            }
            after=body.pagination?.next_cursor;
            if(!after) break;
            if(page===1) report.truncated=true;
          }
          report.posts++;
        } catch { report.failed++; }
      }
    } catch { report.failed++; }
    results.push(report);
  }
  return results;
}
