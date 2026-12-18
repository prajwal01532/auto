import mongoose from 'mongoose';
import { ROLES } from './constants.js';

const userSchema = new mongoose.Schema(
  {
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    name: { type: String, trim: true, default: '' },
    role: { type: String, enum: ROLES, default: 'traveler' },
    language: { type: String, enum: ['en', 'ne'], default: 'en' },
    passwordHash: { type: String, select: false },
    isActive: { type: Boolean, default: true },
    lastLoginAt: Date,
  },
  { timestamps: true }
);

// Partial indexes: accounts created from an offline SMS SOS have a phone but no email (and vice versa).
userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });
userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } });

export default mongoose.model('User', userSchema);
