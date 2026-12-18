import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true },
    currency: { type: String, enum: ['NPR', 'INR', 'USD'], default: 'NPR' },
    perKmRate: { type: Number, default: 100 },
    defaultBaseInspectionRate: { type: Number, default: 300 },
    sosCommissionRate: { type: Number, default: 0.1 },
    doorstepCommissionRate: { type: Number, default: 0.14 },
    monthlyPlanPrice: { type: Number, default: 500 },
    annualPlanPrice: { type: Number, default: 5000 },
    minRadiusKm: { type: Number, default: 5 },
    maxRadiusKm: { type: Number, default: 30 },
    defaultRadiusKm: { type: Number, default: 10 },
    offlineDirectoryKm: { type: Number, default: 15 },
    sosShortcode: { type: String, default: '9800000000' },
    homeServiceMinRating: { type: Number, default: 4.7 },
    // Manual QR payments: travelers and garages pay this eSewa/Khalti wallet, then submit proof.
    paymentNumber: { type: String, default: '9749210465' },
    paymentName: { type: String, default: '' },
    esewaQr: { url: String, publicId: String },
    khaltiQr: { url: String, publicId: String },
  },
  { timestamps: true }
);

settingsSchema.statics.get = async function () {
  return (await this.findOne({ key: 'global' })) || this.create({ key: 'global' });
};

export default mongoose.model('Settings', settingsSchema);
