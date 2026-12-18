import mongoose from 'mongoose';
import { REMINDER_TYPES } from './constants.js';

const reminderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle' },
    type: { type: String, enum: REMINDER_TYPES, required: true },
    title: { type: String, trim: true, required: true },
    dueDate: { type: Date, required: true },
    notes: { type: String, trim: true, default: '' },
    done: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('Reminder', reminderSchema);
