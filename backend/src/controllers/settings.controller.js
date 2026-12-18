import { z } from 'zod';
import cloudinary, { uploadBuffer } from '../config/cloudinary.js';
import { ApiError } from '../utils/ApiError.js';
import Settings from '../models/Settings.js';

export const settingsSchema = z
  .object({
    currency: z.enum(['NPR', 'INR', 'USD']),
    perKmRate: z.number().min(0).max(10000),
    defaultBaseInspectionRate: z.number().min(0),
    sosCommissionRate: z.number().min(0).max(0.5),
    doorstepCommissionRate: z.number().min(0).max(0.5),
    monthlyPlanPrice: z.number().min(0),
    annualPlanPrice: z.number().min(0),
    minRadiusKm: z.number().min(1).max(100),
    maxRadiusKm: z.number().min(1).max(200),
    defaultRadiusKm: z.number().min(1).max(200),
    offlineDirectoryKm: z.number().min(1).max(100),
    sosShortcode: z.string().trim().min(3).max(20),
    homeServiceMinRating: z.number().min(0).max(5),
    paymentNumber: z.string().trim().regex(/^9\d{9}$/, 'Enter a 10-digit wallet number'),
    paymentName: z.string().trim().max(80),
  })
  .partial()
  .refine((s) => !s.minRadiusKm || !s.maxRadiusKm || s.minRadiusKm <= s.maxRadiusKm, 'Min radius must be ≤ max radius');

export async function getPublic(_req, res) {
  const s = await Settings.get();
  const { _id, key, __v, ...rest } = s.toObject();
  if (rest.esewaQr) delete rest.esewaQr.publicId;
  if (rest.khaltiQr) delete rest.khaltiQr.publicId;
  res.json({ success: true, settings: rest });
}

export async function update(req, res) {
  const s = await Settings.get();
  Object.assign(s, req.body);
  await s.save();
  res.json({ success: true, settings: s });
}

/** Admin uploads the eSewa or Khalti QR image that travelers and garages scan to pay. */
export async function uploadQr(req, res) {
  const wallet = req.params.wallet;
  if (!['esewa', 'khalti'].includes(wallet)) throw ApiError.badRequest('Unknown wallet');
  if (!req.file || !/^image\//.test(req.file.mimetype)) throw ApiError.badRequest('Upload the QR as an image (JPG, PNG or WebP)');
  const s = await Settings.get();
  const key = `${wallet}Qr`;
  const old = s[key]?.publicId;
  s[key] = await uploadBuffer(req.file.buffer, { folder: 'payment-qr', resourceType: 'image' });
  await s.save();
  if (old) cloudinary.uploader.destroy(old).catch(() => {});
  res.json({ success: true, settings: s });
}
