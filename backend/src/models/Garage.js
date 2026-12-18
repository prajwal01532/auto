import mongoose from 'mongoose';
import { DOORSTEP_SERVICES, KYC_STATUS, SOS_ISSUES, SPECIALIZATIONS } from './constants.js';

const fileSchema = new mongoose.Schema({ url: String, publicId: String }, { _id: false });

// Public price list: every part (with brand) and repair job the garage charges for.
const rateItemSchema = new mongoose.Schema({
  kind: { type: String, enum: ['part', 'labor'], required: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  brand: { type: String, trim: true, default: '', maxlength: 60 },
  vehicle: { type: String, enum: ['bike', 'car', 'any'], default: 'any' },
  priceMin: { type: Number, required: true, min: 0 },
  priceMax: { type: Number, required: true, min: 0 },
});

// Typical total (parts + labour) for a kind of job, shown to travelers before they book.
const estimateSchema = new mongoose.Schema({
  issueType: { type: String, enum: [...SOS_ISSUES, ...DOORSTEP_SERVICES], required: true },
  min: { type: Number, required: true, min: 0 },
  max: { type: Number, required: true, min: 0 },
}, { _id: false });

const garageSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: { type: String, required: true, trim: true },
    ownerFullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    address: { type: String, trim: true, default: '' },
    highway: { type: String, trim: true, default: '' },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    // Optional Google Maps link / Plus Code the owner pasted, and where it points, so admins can match it to the pin.
    mapsLink: { type: String, trim: true, default: '' },
    mapsLinkLocation: { lat: Number, lng: Number },
    specializations: [{ type: String, enum: SPECIALIZATIONS }],
    about: { type: String, trim: true, default: '', maxlength: 600 },
    rateCard: [rateItemSchema],
    estimates: [estimateSchema],
    // Where the platform sends the garage's share of payments collected by QR.
    payout: {
      method: { type: String, enum: ['esewa', 'khalti', 'bank', null], default: null },
      accountName: { type: String, trim: true, default: '' },
      accountNumber: { type: String, trim: true, default: '' },
      bankName: { type: String, trim: true, default: '' },
    },
    documents: {
      citizenship: fileSchema,
      panVat: fileSchema,
      storefront: [fileSchema],
    },
    citizenshipNumber: { type: String, trim: true },
    panVatNumber: { type: String, trim: true },
    kycStatus: { type: String, enum: KYC_STATUS, default: 'pending', index: true },
    kycNote: { type: String, default: '' },
    kycReviewedAt: Date,
    subscription: {
      plan: { type: String, enum: ['monthly', 'annual', null], default: null },
      expiresAt: Date,
    },
    baseInspectionRate: { type: Number, default: 300, min: 0 },
    homeServiceCertified: { type: Boolean, default: false },
    isOnline: { type: Boolean, default: false },
    rating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    stats: {
      jobsCompleted: { type: Number, default: 0 },
      totalResponseMinutes: { type: Number, default: 0 },
    },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

garageSchema.index({ location: '2dsphere' });

garageSchema.virtual('subscriptionActive').get(function () {
  return Boolean(this.subscription?.expiresAt && this.subscription.expiresAt > new Date());
});

garageSchema.virtual('avgResponseMinutes').get(function () {
  const { jobsCompleted, totalResponseMinutes } = this.stats || {};
  return jobsCompleted ? Math.round(totalResponseMinutes / jobsCompleted) : null;
});

/** Query filter for garages travelers may see and dispatch to. */
garageSchema.statics.eligibleFilter = function () {
  return { kycStatus: 'verified', 'subscription.expiresAt': { $gt: new Date() } };
};

export default mongoose.model('Garage', garageSchema);
