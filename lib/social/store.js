import SocialEnquiry from "@/models/SocialEnquiry";
export async function storeEnquiry(event) {
  // Built-in _id uniqueness prevents duplicate inserts even before secondary indexes exist.
  try {
    const result = await SocialEnquiry.updateOne({ _id: event._id, key: event.key }, { $setOnInsert: event }, { upsert: true, setDefaultsOnInsert: true, timestamps: false });
    return Boolean(result.upsertedCount);
  } catch (error) {
    if (error?.code === 11000 && await SocialEnquiry.exists({ _id: event._id, key: event.key })) return false;
    throw error;
  }
}
