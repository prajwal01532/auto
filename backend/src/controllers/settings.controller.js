import { z } from 'zod';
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
  })
  .partial()
  .refine((s) => !s.minRadiusKm || !s.maxRadiusKm || s.minRadiusKm <= s.maxRadiusKm, 'Min radius must be ≤ max radius');

export async function getPublic(_req, res) {
  const s = await Settings.get();
  const { _id, key, __v, ...rest } = s.toObject();
  res.json({ success: true, settings: rest });
}

export async function update(req, res) {
  const s = await Settings.get();
  Object.assign(s, req.body);
  await s.save();
  res.json({ success: true, settings: s });
}
