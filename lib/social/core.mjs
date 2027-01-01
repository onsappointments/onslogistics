import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const PROFILES = Object.freeze({
  default: { branch: "LDH", facebook: "103442252201452" },
  "ons-delhi-ncr": { branch: "DEL", facebook: "1473054269235582" },
});
export const BRANCH_PERMISSIONS = { LDH: "social:ldh", DEL: "social:del" };
const str = (v, max = 500) => typeof v === "string" ? v.trim().slice(0, max) : "";
export function branchesFor(user) {
  if (user?.role !== "admin") return [];
  if (user.adminType === "super_admin") return ["LDH", "DEL"];
  if (!["sales", "manager"].includes(user.adminType)) return [];
  return Object.keys(BRANCH_PERMISSIONS).filter(b => user.permissions?.includes(BRANCH_PERMISSIONS[b]));
}
export function canConvert(user) {
  return branchesFor(user).length > 0 && (user.adminType === "super_admin" || user.permissions?.includes("quote:request"));
}
export function verifySignature(raw, ts, signature, secret, now = Date.now()) {
  if (!secret || !/^\d{10}$/.test(ts || "") || Math.abs(now / 1000 - Number(ts)) > 300 || !/^sha256=[0-9a-f]{64}$/i.test(signature || "")) return false;
  const expected = createHmac("sha256", secret).update(ts + ".").update(raw).digest();
  return timingSafeEqual(expected, Buffer.from(signature.slice(7), "hex"));
}
function date(value) {
  const d = new Date(typeof value === "number" && value < 1e12 ? value * 1000 : value);
  return Number.isFinite(d.getTime()) ? d : null;
}
export function normalizeWebhook(event) {
  if (!event || typeof event !== "object" || event.test === true) return null;
  const profile = Object.hasOwn(PROFILES, event.profile_username) ? event.profile_username : null;
  const platform = event.platform;
  if (!profile || !["instagram", "facebook"].includes(platform)) return null;
  const accountId = str(event.account_id);
  if (!accountId || (platform === "facebook" && accountId !== PROFILES[profile].facebook)) return null;
  const kind = event.event === "dm_received" ? "message" : event.event === "comment_received" ? "comment" : null;
  if (!kind) return null;
  const msg = kind === "message" ? event.message : event.comment;
  const sender = kind === "message" ? event.sender : msg?.from;
  const externalId = str(msg?.id, 1500);
  if (!externalId || !sender || str(sender.id) === accountId) return null;
  const content = str(msg.text, 10000);
  const hasAttachment = Array.isArray(msg.attachments) && msg.attachments.length > 0;
  if (!content && !hasAttachment) return null;
  // Profile+platform+kind+provider ID is identical for webhook and polling.
  const key = createHash("sha256").update(JSON.stringify([profile, platform, kind, externalId])).digest("hex");
  return {
    _id: key.slice(0,24), key, profile, branch: PROFILES[profile].branch, platform, kind,
    externalId, accountId, senderId: str(sender.id),
    senderName: str(sender.name || sender.username),
    content, hasAttachment, postId: str(event.post?.id),
    occurredAt: date(event.timestamp ?? event.created_at) || new Date(),
    replyTimestampVerified: Boolean(date(event.timestamp ?? event.created_at)),
  };
}
export function normalizeComment(profile, post, comment) {
  if (!Object.hasOwn(PROFILES, profile) || !post?.startsWith(PROFILES[profile].facebook + "_")) return null;
  return normalizeWebhook({
    event: "comment_received", profile_username: profile, platform: "facebook",
    account_id: PROFILES[profile].facebook, comment: { id: comment.id, text: comment.text, from: comment.user || comment.from },
    post: { id: post }, created_at: comment.timestamp || comment.created_time,
  });
}
export function allowedQuoteFields(body) {
  const names = ["fromCountry","toCountry","fromCity","toCity","fromLocationType","toLocationType","fromICD","toICD","fromState","toState","fromPostal","toPostal","item","modeOfTransport","freightTerms","containerType","modeOfShipment","serviceScope","goodsPurpose","valueOfGoods","currency","dimensions","pieces","imoCode","natureOfGoods","temperature","totalWeight","weightMeasure","shipmentType","firstName","lastName","company","gstin","email","phoneCountryCode","phone","whatsappNumber","yourWebsite","customerType","preferredContactMethod","bestTimeToCall","bestTimeToEmail","message"];
  const data = {};
  for (const name of names) {
    const value = str(body?.[name], name === "message" ? 10000 : 500);
    if (value) data[name] = value;
  }
  const required = ["email","item","company","fromCountry","toCountry","fromLocationType","toLocationType","modeOfTransport","modeOfShipment","serviceScope","shipmentType","phoneCountryCode"];
  const missing = required.filter(k => !data[k]);
  if (missing.length) throw new Error("Missing fields: " + missing.join(", "));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) throw new Error("Enter a valid customer email.");
  if (!["Air","Air Courier","Sea","Road"].includes(data.modeOfTransport) || !["import","export","courier","Cross Trade"].includes(data.shipmentType)) throw new Error("Select valid shipment and transport types.");
  if (![data.fromLocationType,data.toLocationType].every(v => ["Port","Door","ICD"].includes(v)) || !["CUSTOMS","FREIGHT_FORWARDING","CUSTOMS_AND_FREIGHT_FORWARDING"].includes(data.serviceScope)) throw new Error("Select valid locations and service scope.");
  if (![data.fromCountry,data.toCountry].every(v => /^[A-Z]{2}$/.test(v))) throw new Error("Select valid countries.");
  if (data.gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(data.gstin = data.gstin.toUpperCase())) throw new Error("Invalid GSTIN.");
  data.email = data.email.toLowerCase();
  return data;
}
