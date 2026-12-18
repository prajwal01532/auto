import mongoose from 'mongoose';

const offerSchema = new mongoose.Schema(
  {
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceRequest', required: true, index: true },
    garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage', required: true },
    distanceKm: { type: Number, required: true },
    etaMinutes: { type: Number, required: true, min: 1 },
    baseInspectionRate: { type: Number, required: true, min: 0 },
    travelFee: { type: Number, required: true, min: 0 },
    estimateTotal: { type: Number, required: true },
    note: { type: String, default: '', maxlength: 300 },
    status: { type: String, enum: ['pending', 'accepted', 'rejected', 'withdrawn'], default: 'pending' },
  },
  { timestamps: true }
);

offerSchema.index({ request: 1, garage: 1 }, { unique: true });

export default mongoose.model('Offer', offerSchema);
