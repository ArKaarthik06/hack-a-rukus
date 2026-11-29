import mongoose from 'mongoose';

const aiHintCacheSchema = new mongoose.Schema(
  {
    cacheKey: { type: String, required: true, unique: true, index: true },
    model: { type: String, required: true },
    hint: { type: String, required: true },
  },
  { timestamps: true }
);

export default mongoose.model('AiHintCache', aiHintCacheSchema);
