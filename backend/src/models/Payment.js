import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    purpose: { type: String, enum: ['subscription', 'service', 'advance'], required: true },
    garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage' },
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceRequest' },
    plan: { type: String, enum: ['monthly', 'annual'] },
    amount: { type: Number, required: true },
    method: { type: String, default: 'esewa' }, // wallet the user paid from: esewa | khalti
    transactionId: { type: String, trim: true }, // the wallet's transaction code, entered by the payer
    proof: { url: String, publicId: String }, // screenshot of the completed payment
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    reviewNote: String,
    transactionUuid: { type: String, required: true, unique: true },
    status: { type: String, enum: ['initiated', 'pending_review', 'complete', 'failed', 'rejected'], default: 'initiated', index: true },
    refId: String,
    raw: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

export default mongoose.model('Payment', paymentSchema);
