import mongoose from 'mongoose';

const dmSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['traveler', 'garage'], required: true },
    text: { type: String, required: true, maxlength: 1000 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

/** Direct chat between a traveler and a garage, outside any single request. */
const conversationSchema = new mongoose.Schema(
  {
    traveler: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage', required: true, index: true },
    messages: [dmSchema],
    lastMessageAt: { type: Date, default: Date.now },
    unreadTraveler: { type: Number, default: 0 },
    unreadGarage: { type: Number, default: 0 },
  },
  { timestamps: true }
);

conversationSchema.index({ traveler: 1, garage: 1 }, { unique: true });

export default mongoose.model('Conversation', conversationSchema);
