import mongoose from 'mongoose';
import { VEHICLE_TYPES } from './constants.js';

const vehicleSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: VEHICLE_TYPES, required: true },
    plate: { type: String, required: true, trim: true, uppercase: true },
    make: { type: String, trim: true, default: '' },
    model: { type: String, trim: true, default: '' },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('Vehicle', vehicleSchema);
