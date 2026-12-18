import mongoose from 'mongoose';

/** Money the admin sent to a garage for its share of payments the platform collected. */
const payoutSchema = new mongoose.Schema(
  {
    garage: { type: mongoose.Schema.Types.ObjectId, ref: 'Garage', required: true, index: true },
    amount: { type: Number, required: true, min: 1 },
    method: { type: String, enum: ['esewa', 'khalti', 'bank'], required: true },
    accountNumber: { type: String, trim: true },
    transactionId: { type: String, required: true, trim: true },
    note: { type: String, trim: true, default: '' },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model('Payout', payoutSchema);
