import { z } from 'zod';
import cloudinary, { uploadBuffer } from '../config/cloudinary.js';
import SiteContent from '../models/SiteContent.js';
import { ApiError } from '../utils/ApiError.js';

// Keys are the frontend's text ids, e.g. "hero.title" or "step3.d". Letters, digits, dots and underscores only,
// starting with a letter, so nothing like "__proto__" can get in.
const textKey = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_.]{0,63}$/, 'Invalid text id');
const text = z.string().max(600, 'Each text can be at most 600 characters').transform((v) => v.trim());

export const contentSchema = z
  .object({
    entries: z.array(z.object({ key: textKey, en: text.optional().default(''), ne: text.optional().default('') })).max(800),
    sections: z.object({
      slider: z.boolean(), strip: z.boolean(), how: z.boolean(), features: z.boolean(),
      why: z.boolean(), doorstep: z.boolean(), garages: z.boolean(),
    }).partial(),
    autoplay: z.object({
      howSeconds: z.number().min(2, 'Autoplay must be at least 2 seconds').max(20, 'Autoplay can be at most 20 seconds'),
      featuresSeconds: z.number().min(2, 'Autoplay must be at least 2 seconds').max(20, 'Autoplay can be at most 20 seconds'),
      doorstepSeconds: z.number().min(2, 'Autoplay must be at least 2 seconds').max(20, 'Autoplay can be at most 20 seconds'),
    }).partial(),
  })
  .partial();

function toPublic(doc) {
  const o = doc.toObject();
  return {
    entries: (o.entries || []).filter((e) => e.en || e.ne),
    sections: o.sections,
    autoplay: o.autoplay,
    aboutImage: o.aboutImage?.url ? { url: o.aboutImage.url } : null,
    updatedAt: o.updatedAt,
  };
}

export async function getPublic(_req, res) {
  const doc = await SiteContent.get();
  res.json({ success: true, content: toPublic(doc) });
}

export async function update(req, res) {
  const doc = await SiteContent.get();
  const { entries, sections, autoplay } = req.body;
  if (entries) {
    // one row per key (last one wins); rows with both languages empty are dropped = back to the built-in text
    const byKey = new Map();
    for (const e of entries) byKey.set(e.key, e);
    doc.entries = [...byKey.values()].filter((e) => e.en || e.ne);
  }
  if (sections) Object.assign(doc.sections, sections);
  if (autoplay) Object.assign(doc.autoplay, autoplay);
  await doc.save();
  res.json({ success: true, content: toPublic(doc) });
}

/** Image for the "Why Sahayog" section. Sending no file removes it (back to the built-in picture). */
export async function uploadAboutImage(req, res) {
  const doc = await SiteContent.get();
  const old = doc.aboutImage?.publicId;
  if (req.file) {
    if (!/^image\//.test(req.file.mimetype)) throw ApiError.badRequest('Upload an image (JPG, PNG or WebP)');
    doc.aboutImage = await uploadBuffer(req.file.buffer, { folder: 'site', resourceType: 'image' });
  } else {
    doc.aboutImage = undefined;
  }
  await doc.save();
  if (old) cloudinary.uploader.destroy(old).catch(() => {});
  res.json({ success: true, content: toPublic(doc) });
}
