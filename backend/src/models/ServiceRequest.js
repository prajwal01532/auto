import mongoose from 'mongoose';
import { DOORSTEP_SERVICES, PAYMENT_METHODS, REQUEST_STATUS, SOS_ISSUES, VEHICLE_TYPES } from './constants.js';

const invoiceItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true },
    kind: { type: String, enum: ['part', 'labor', 'inspection', 'travel', 'other'], default: 'other' },
    qty: { type: Number, default: 1, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: String,
    text: { type: String, maxlength: 1000 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const requestSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['sos', 'doorstep'], required: true, index: true },
    source: { type: String, enum: ['app', 'sms'], default: 'app' },
    traveler: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    contactPhone: String,
    vehicle: {
      type: { type: String, enum: VEHICLE_TYPES },
      plate: String,
      make: String,
      model: String,
    },
    issueType: { type: String, enum: SOS_ISSUES },
    serviceCategory: { type: String, enum: DOORSTEP_SERVICES },
    description: { type: String, default: '', maxlength: 1000 },
    photo: { url: String, publicId: String },
    voiceNote: { url: String, publicId: String },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    landmark: { type: String, default: '' },
    radiusKm: { type: Number, default: 10 },
    scheduledAt: Date,
    status: { type: String, enum: REQUEST_STATUS, default: 'open', index: true },
    garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage', index: true },
    acceptedOffer: { type: mongoose.Schema.Types.ObjectId, ref: 'Offer' },
    arrivalOtp: { type: String, select: false },
    garageLiveLocation: { lat: Number, lng: Number, at: Date },
    invoice: {
      items: [invoiceItemSchema],
      travelFee: Number,
      subtotal: Number,
      total: Number,
      commissionRate: Number,
      commission: Number,
      garageEarning: Number,
      currency: { type: String, default: 'NPR' },
      issuedAt: Date,
    },
    payment: {
      method: { type: String, enum: PAYMENT_METHODS },
      status: { type: String, enum: ['unpaid', 'pending', 'paid'], default: 'unpaid' },
      transactionUuid: String,
      refId: String,
      paidAt: Date,
    },
    review: { rating: { type: Number, min: 1, max: 5 }, comment: String, at: Date },
    messages: [messageSchema],
    timeline: [{ status: String, at: { type: Date, default: Date.now }, note: String, _id: false }],
    assignedAt: Date,
    startedAt: Date,
    completedAt: Date,
  },
  { timestamps: true }
);

requestSchema.index({ location: '2dsphere' });

requestSchema.methods.setStatus = function (status, note) {
  this.status = status;
  this.timeline.push({ status, note });
};

export default mongoose.model('ServiceRequest', requestSchema);
