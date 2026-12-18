import { z } from 'zod';
import { VEHICLE_TYPES } from '../models/constants.js';
import Vehicle from '../models/Vehicle.js';
import { ApiError } from '../utils/ApiError.js';

export const vehicleSchema = z.object({
  type: z.enum(VEHICLE_TYPES),
  plate: z.string().trim().min(2).max(30),
  make: z.string().trim().max(40).optional(),
  model: z.string().trim().max(40).optional(),
  isDefault: z.boolean().optional(),
});

async function clearDefault(owner, isDefault) {
  if (isDefault) await Vehicle.updateMany({ owner }, { isDefault: false });
}

export async function list(req, res) {
  const vehicles = await Vehicle.find({ owner: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
  res.json({ success: true, vehicles });
}

export async function create(req, res) {
  const count = await Vehicle.countDocuments({ owner: req.user._id });
  const isDefault = req.body.isDefault ?? count === 0;
  await clearDefault(req.user._id, isDefault);
  const vehicle = await Vehicle.create({ ...req.body, isDefault, owner: req.user._id });
  res.status(201).json({ success: true, vehicle });
}

export async function update(req, res) {
  await clearDefault(req.user._id, req.body.isDefault);
  const vehicle = await Vehicle.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, req.body, { returnDocument: 'after', runValidators: true });
  if (!vehicle) throw ApiError.notFound('Vehicle not found');
  res.json({ success: true, vehicle });
}

export async function remove(req, res) {
  const vehicle = await Vehicle.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!vehicle) throw ApiError.notFound('Vehicle not found');
  res.json({ success: true });
}
