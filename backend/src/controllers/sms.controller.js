import User from '../models/User.js';
import Garage from '../models/Garage.js';
import { sendSms } from '../services/sms.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { createRequest } from './request.controller.js';

const ISSUE_CODES = { FT: 'flat_tire', DB: 'dead_battery', EN: 'engine_trouble', OH: 'overheating', TW: 'towing', OF: 'out_of_fuel' };

/**
 * Parses the compact offline SOS text composed by the app, e.g. "SOS 27.7172,85.3240 FT CAR BA2PA1234".
 * Exported so it can be unit tested.
 */
export function parseSosText(text) {
  const m = String(text || '').trim().match(/^SOS\s+(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)(?:\s+([A-Z]{2}))?(?:\s+([A-Z]+))?(?:\s+(\S+))?/i);
  if (!m) return null;
  const vehicleTypes = { BIKE: 'bike', CAR: 'car', SUV: 'suv', EV: 'ev', TRUCK: 'truck' };
  return {
    lat: Number(m[1]),
    lng: Number(m[2]),
    issueType: ISSUE_CODES[(m[3] || '').toUpperCase()] || 'other',
    vehicleType: vehicleTypes[(m[4] || '').toUpperCase()],
    plate: m[5],
  };
}

/** Webhook for the SMS gateway forwarding texts sent to the emergency shortcode. */
export async function inbound(req, res) {
  if (!env.smsWebhookToken) throw new ApiError(503, 'SMS webhook not configured');
  if (req.headers['x-sms-token'] !== env.smsWebhookToken) throw ApiError.unauthorized('Bad webhook token');
  const from = String(req.body.from || '').replace(/^\+?977/, '').trim();
  const parsed = parseSosText(req.body.text);
  if (!/^9\d{9}$/.test(from) || !parsed) throw ApiError.badRequest('Unrecognised SOS message');

  let user = await User.findOne({ phone: from });
  if (!user) user = await User.create({ phone: from, role: 'traveler' });
  if (user.role !== 'traveler') throw ApiError.badRequest('Only traveler accounts can raise SOS');

  const { request, notifiedGarages } = await createRequest('sos', user, { ...parsed, contactPhone: from }, null, 'sms');
  const nearest = await Garage.find({
    ...Garage.eligibleFilter(),
    location: { $nearSphere: { $geometry: request.location, $maxDistance: request.radiusKm * 1000 } },
  }).limit(3).select('name phone');
  const list = nearest.map((g) => `${g.name} ${g.phone}`).join('; ');
  await sendSms(from, `Sahayog Auto: SOS received, ${notifiedGarages} garages alerted. ${list ? `Nearest: ${list}` : 'We will call you shortly.'}`);
  res.status(201).json({ success: true, requestId: request._id, notifiedGarages });
}
