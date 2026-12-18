import mongoose from 'mongoose';

/** Admin-managed banner image shown in the public slider. */
const slideSchema = new mongoose.Schema(
  {
    image: { url: { type: String, required: true }, publicId: String },
    title: { type: String, trim: true, default: '', maxlength: 120 },
    subtitle: { type: String, trim: true, default: '', maxlength: 240 },
    ctaLabel: { type: String, trim: true, default: '', maxlength: 40 },
    ctaLink: { type: String, trim: true, default: '', maxlength: 300 },
    active: { type: Boolean, default: true },
    order: { type: Number, default: 0, index: true },
  },
  { timestamps: true }
);

export default mongoose.model('Slide', slideSchema);
