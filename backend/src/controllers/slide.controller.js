import { z } from 'zod';
import cloudinary, { uploadBuffer } from '../config/cloudinary.js';
import Slide from '../models/Slide.js';
import { ApiError } from '../utils/ApiError.js';

const bool = z.preprocess((v) => (typeof v === 'string' ? v === 'true' : v), z.boolean());
// Internal paths (/login) or absolute http(s) URLs only.
const link = z.string().trim().max(300).refine((v) => v === '' || v.startsWith('/') || /^https?:\/\//i.test(v), 'Link must start with / or http(s)://');

export const slideSchema = z.object({
  title: z.string().trim().max(120).optional(),
  subtitle: z.string().trim().max(240).optional(),
  ctaLabel: z.string().trim().max(40).optional(),
  ctaLink: link.optional(),
  active: bool.optional(),
});
export const reorderSchema = z.object({ ids: z.array(z.string()).min(1).max(50) });

const isImage = (file) => /^image\//.test(file?.mimetype || '');

export async function listPublic(_req, res) {
  const slides = await Slide.find({ active: true }).sort({ order: 1, createdAt: 1 }).limit(10).select('-image.publicId');
  res.json({ success: true, slides });
}

export async function listAll(_req, res) {
  const slides = await Slide.find().sort({ order: 1, createdAt: 1 });
  res.json({ success: true, slides });
}

export async function create(req, res) {
  if (!req.file) throw ApiError.badRequest('Choose an image for the slide');
  if (!isImage(req.file)) throw ApiError.badRequest('Slides must be images (JPG, PNG or WebP)');
  const image = await uploadBuffer(req.file.buffer, { folder: 'slides', resourceType: 'image' });
  const last = await Slide.findOne().sort({ order: -1 }).select('order');
  const slide = await Slide.create({ ...req.body, image, order: (last?.order ?? -1) + 1 });
  res.status(201).json({ success: true, slide });
}

export async function update(req, res) {
  const slide = await Slide.findById(req.params.id);
  if (!slide) throw ApiError.notFound('Slide not found');
  if (req.file) {
    if (!isImage(req.file)) throw ApiError.badRequest('Slides must be images (JPG, PNG or WebP)');
    const old = slide.image?.publicId;
    slide.image = await uploadBuffer(req.file.buffer, { folder: 'slides', resourceType: 'image' });
    if (old) cloudinary.uploader.destroy(old).catch(() => {});
  }
  Object.assign(slide, req.body);
  await slide.save();
  res.json({ success: true, slide });
}

export async function remove(req, res) {
  const slide = await Slide.findByIdAndDelete(req.params.id);
  if (!slide) throw ApiError.notFound('Slide not found');
  if (slide.image?.publicId) cloudinary.uploader.destroy(slide.image.publicId).catch(() => {});
  res.json({ success: true });
}

export async function reorder(req, res) {
  await Slide.bulkWrite(req.body.ids.map((id, order) => ({ updateOne: { filter: { _id: id }, update: { order } } })));
  res.json({ success: true, slides: await Slide.find().sort({ order: 1, createdAt: 1 }) });
}
