import mongoose from "mongoose";
const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  key: { type: String, required: true },
  profile: { type: String, required: true },
  branch: { type: String, enum: ["LDH","DEL"], required: true },
  platform: { type: String, enum: ["instagram","facebook","outlook"], required: true },
  kind: { type: String, enum: ["message","comment"], required: true },
  externalId: String, accountId: String, senderId: String, senderName: String,
  subject:String, conversationId:String, replyTo:String, bodyTruncated:Boolean, retentionCompactedAt:Date,
  content: String, hasAttachment: Boolean, postId: String, occurredAt: Date, replyTimestampVerified: Boolean,
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  ownerName: String,
  replyLock: String,
  quoteId: { type: mongoose.Schema.Types.ObjectId, ref: "Quote", default: null },
  convertedAt: Date,
  status: { type: String, enum: ["new","claimed","converting","converted","dismissed"], default: "new" },
}, { timestamps: true });
schema.index({ branch: 1, occurredAt: -1, _id: -1 });
schema.index({ branch:1, profile:1, platform:1, accountId:1, kind:1, senderId:1, occurredAt:-1, _id:-1 });
schema.index({branch:1,platform:1,accountId:1,conversationId:1,occurredAt:-1});
schema.index({platform:1,status:1,retentionCompactedAt:1,occurredAt:1});
export default mongoose.models.SocialEnquiry || mongoose.model("SocialEnquiry", schema);
