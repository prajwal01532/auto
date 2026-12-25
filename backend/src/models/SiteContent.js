import mongoose from 'mongoose';

/**
 * Admin-managed website content (one document). Text edits are stored as a list of
 * { key, en, ne } overrides on top of the texts built into the frontend; an empty value
 * means "use the built-in text". Keys look like "hero.title", so they are kept as values,
 * never as MongoDB field names (which cannot contain dots safely).
 */
const entrySchema = new mongoose.Schema(
  {
    key: { type: String, required: true, maxlength: 64 },
    en: { type: String, default: '', maxlength: 600 },
    ne: { type: String, default: '', maxlength: 600 },
  },
  { _id: false }
);

const siteContentSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'site', unique: true },
    entries: { type: [entrySchema], default: [] },
    sections: {
      slider: { type: Boolean, default: true },
      strip: { type: Boolean, default: true },
      how: { type: Boolean, default: true },
      features: { type: Boolean, default: true },
      why: { type: Boolean, default: true },
      doorstep: { type: Boolean, default: true },
      garages: { type: Boolean, default: true },
    },
    autoplay: {
      howSeconds: { type: Number, default: 4, min: 2, max: 20 },
      featuresSeconds: { type: Number, default: 5, min: 2, max: 20 },
      doorstepSeconds: { type: Number, default: 4.5, min: 2, max: 20 },
    },
    aboutImage: { url: String, publicId: String },
  },
  { timestamps: true }
);

siteContentSchema.statics.get = async function () {
  return (await this.findOne({ key: 'site' })) || this.create({ key: 'site' });
};

export default mongoose.model('SiteContent', siteContentSchema);
