import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    purpose: { type: String, enum: ['subscription', 'service'], required: true },
    garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage' },
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceRequest' },
    plan: { type: String, enum: ['monthly', 'annual'] },
    amount: { type: Number, required: true },
    method: { type: String, default: 'esewa' },
    transactionUuid: { type: String, required: true, unique: true },
    status: { type: String, enum: ['initiated', 'complete', 'failed'], default: 'initiated' },
    refId: String,
    raw: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

export default mongoose.model('Payment', paymentSchema);
