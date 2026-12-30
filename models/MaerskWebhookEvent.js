import mongoose from "mongoose";

/**
 * Durable inbox for Maersk CloudEvents. This collection is deliberately
 * independent of ERP jobs/shipments so later consumers can process events
 * idempotently without coupling webhook receipt to operational workflows.
 */
const MaerskWebhookEventSchema = new mongoose.Schema({
  product: { type: String, enum: ["booking-status", "ocean-track-and-trace"], required: true },
  eventId: { type: String, required: true, maxlength: 100 },
  source: { type: String, required: true, maxlength: 4096 },
  eventType: { type: String, required: true, maxlength: 255 },
  eventTime: { type: Date, default: null },
  subscriptionReference: { type: String, default: null },
  payload: { type: mongoose.Schema.Types.Mixed, required: true },
  receivedAt: { type: Date, default: Date.now, required: true },
  processingStatus: { type: String, enum: ["received", "processed", "failed"], default: "received" },
}, { timestamps: true, minimize: false });

MaerskWebhookEventSchema.index({ product: 1, source: 1, eventId: 1 }, { unique: true });
MaerskWebhookEventSchema.index({ receivedAt: -1 });
MaerskWebhookEventSchema.index({ processingStatus: 1, receivedAt: 1 });

export default mongoose.models.MaerskWebhookEvent
  || mongoose.model("MaerskWebhookEvent", MaerskWebhookEventSchema);
