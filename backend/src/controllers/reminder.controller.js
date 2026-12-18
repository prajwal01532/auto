import { z } from 'zod';
import { REMINDER_TYPES } from '../models/constants.js';
import Reminder from '../models/Reminder.js';
import Vehicle from '../models/Vehicle.js';
import { ApiError } from '../utils/ApiError.js';

export const reminderSchema = z.object({
  type: z.enum(REMINDER_TYPES),
  title: z.string().trim().min(2).max(100),
  dueDate: z.coerce.date(),
  vehicle: z.string().optional().nullable(),
  notes: z.string().trim().max(500).optional(),
  done: z.boolean().optional(),
});

async function assertVehicle(userId, vehicleId) {
  if (vehicleId && !(await Vehicle.exists({ _id: vehicleId, owner: userId }))) throw ApiError.badRequest('Unknown vehicle');
}

export async function list(req, res) {
  const reminders = await Reminder.find({ user: req.user._id }).populate('vehicle', 'plate type').sort({ done: 1, dueDate: 1 });
  const soon = new Date(Date.now() + 30 * 86400000);
  const upcoming = reminders.filter((r) => !r.done && r.dueDate <= soon).length;
  res.json({ success: true, reminders, upcoming });
}

export async function create(req, res) {
  await assertVehicle(req.user._id, req.body.vehicle);
  const reminder = await Reminder.create({ ...req.body, vehicle: req.body.vehicle || undefined, user: req.user._id });
  res.status(201).json({ success: true, reminder });
}

export async function update(req, res) {
  await assertVehicle(req.user._id, req.body.vehicle);
  const reminder = await Reminder.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, req.body, { returnDocument: 'after', runValidators: true });
  if (!reminder) throw ApiError.notFound('Reminder not found');
  res.json({ success: true, reminder });
}

export async function remove(req, res) {
  const reminder = await Reminder.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!reminder) throw ApiError.notFound('Reminder not found');
  res.json({ success: true });
}
