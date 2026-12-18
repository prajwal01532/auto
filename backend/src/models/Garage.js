import mongoose from 'mongoose';
import { KYC_STATUS, SPECIALIZATIONS } from './constants.js';

const fileSchema = new mongoose.Schema({ url: String, publicId: String }, { _id: false });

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
    specializations: [{ type: String, enum: SPECIALIZATIONS }],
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
