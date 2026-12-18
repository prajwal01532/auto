import { z } from 'zod';
import Garage from '../models/Garage.js';
import { ACTIVE_STATUSES } from '../models/constants.js';
import Payment from '../models/Payment.js';
import ServiceRequest from '../models/ServiceRequest.js';
import User from '../models/User.js';
import { emitTo, rooms } from '../services/realtime.js';
import { ApiError } from '../utils/ApiError.js';

export const kycSchema = z.object({
  status: z.enum(['pending', 'verified', 'rejected', 'suspended']).optional(),
  note: z.string().trim().max(500).optional(),
  homeServiceCertified: z.boolean().optional(),
});
export const grantSchema = z.object({ plan: z.enum(['monthly', 'annual']) });

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function stats(_req, res) {
  const since30 = new Date(Date.now() - 30 * 86400000);
  const [users, garages, requests, commission, subs, response, daily, hotspots] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    Garage.aggregate([{ $group: { _id: '$kycStatus', count: { $sum: 1 } } }]),
    ServiceRequest.aggregate([{ $group: { _id: { kind: '$kind', status: '$status' }, count: { $sum: 1 } } }]),
    ServiceRequest.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: '$kind', commission: { $sum: '$invoice.commission' }, gmv: { $sum: '$invoice.total' }, jobs: { $sum: 1 } } },
    ]),
    Payment.aggregate([{ $match: { purpose: 'subscription', status: 'complete' } }, { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } }]),
    ServiceRequest.aggregate([
      { $match: { kind: 'sos', startedAt: { $exists: true } } },
      { $project: { mins: { $divide: [{ $subtract: ['$startedAt', '$createdAt'] }, 60000] } } },
      { $group: { _id: null, avg: { $avg: '$mins' } } },
    ]),
    ServiceRequest.aggregate([
      { $match: { createdAt: { $gte: since30 } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, sos: { $sum: { $cond: [{ $eq: ['$kind', 'sos'] }, 1, 0] } }, doorstep: { $sum: { $cond: [{ $eq: ['$kind', 'doorstep'] }, 1, 0] } } } },
      { $sort: { _id: 1 } },
    ]),
    ServiceRequest.aggregate([
      { $match: { kind: 'sos', createdAt: { $gte: since30 } } },
      { $group: { _id: { $ifNull: ['$issueType', 'other'] }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
  ]);
  const activeSubscribed = await Garage.countDocuments(Garage.eligibleFilter());
  const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.count]));
  res.json({
    success: true,
    users: toMap(users),
    garages: { ...toMap(garages), activeSubscribed },
    requests,
    revenue: {
      commissions: Object.fromEntries(commission.map((c) => [c._id, { commission: c.commission, gmv: c.gmv, jobs: c.jobs }])),
      subscriptions: subs[0] || { total: 0, count: 0 },
    },
    avgSosResponseMinutes: response[0] ? Math.round(response[0].avg) : null,
    daily,
    issueBreakdown: hotspots,
  });
}

export async function listGarages(req, res) {
  const filter = {};
  if (req.query.status) filter.kycStatus = req.query.status;
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q)), 'i');
    filter.$or = [{ name: rx }, { ownerFullName: rx }, { phone: rx }, { panVatNumber: rx }];
  }
  const garages = await Garage.find(filter).populate('owner', 'phone name').sort({ createdAt: -1 }).limit(200);
  res.json({ success: true, garages });
}

export async function getGarage(req, res) {
  const garage = await Garage.findById(req.params.id).populate('owner', 'phone name createdAt');
  if (!garage) throw ApiError.notFound('Garage not found');
  const recentJobs = await ServiceRequest.find({ garage: garage._id }).sort({ createdAt: -1 }).limit(20).select('kind status issueType serviceCategory invoice.total review createdAt');
  res.json({ success: true, garage, recentJobs });
}

export async function updateKyc(req, res) {
  const garage = await Garage.findById(req.params.id);
  if (!garage) throw ApiError.notFound('Garage not found');
  if (req.body.status) {
    garage.kycStatus = req.body.status;
    garage.kycReviewedAt = new Date();
    if (req.body.status !== 'verified') garage.isOnline = false;
  }
  if (req.body.note !== undefined) garage.kycNote = req.body.note;
  if (req.body.homeServiceCertified !== undefined) garage.homeServiceCertified = req.body.homeServiceCertified;
  await garage.save();
  emitTo(rooms.user(garage.owner), 'garage:kyc', { status: garage.kycStatus, note: garage.kycNote });
  res.json({ success: true, garage });
}

/** Records an offline (cash / bank) subscription payment. */
export async function grantSubscription(req, res) {
  const garage = await Garage.findById(req.params.id);
  if (!garage) throw ApiError.notFound('Garage not found');
  const start = garage.subscription?.expiresAt > new Date() ? new Date(garage.subscription.expiresAt) : new Date();
  start.setMonth(start.getMonth() + (req.body.plan === 'annual' ? 12 : 1));
  garage.subscription = { plan: req.body.plan, expiresAt: start };
  await garage.save();
  res.json({ success: true, garage });
}

export async function listRequests(req, res) {
  const filter = {};
  if (req.query.kind) filter.kind = req.query.kind;
  if (req.query.status === 'active') filter.status = { $in: ACTIVE_STATUSES };
  else if (req.query.status) filter.status = req.query.status;
  const requests = await ServiceRequest.find(filter)
    .select('-messages -arrivalOtp')
    .populate('traveler', 'name phone')
    .populate('garage', 'name phone')
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(req.query.limit) || 200, 500));
  res.json({ success: true, requests });
}

export async function telemetry(_req, res) {
  const [active, garages] = await Promise.all([
    ServiceRequest.find({ status: { $in: ACTIVE_STATUSES } }).select('kind status issueType serviceCategory location createdAt garage landmark').populate('garage', 'name'),
    Garage.find({ kycStatus: 'verified' }).select('name location isOnline rating subscription specializations'),
  ]);
  res.json({ success: true, active, garages });
}

export async function listUsers(req, res) {
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.q) filter.$or = [{ phone: new RegExp(escapeRegex(String(req.query.q))) }, { name: new RegExp(escapeRegex(String(req.query.q)), 'i') }];
  const users = await User.find(filter).sort({ createdAt: -1 }).limit(300);
  res.json({ success: true, users });
}

export async function setUserActive(req, res) {
  if (String(req.params.id) === String(req.user._id)) throw ApiError.badRequest('You cannot disable yourself');
  const user = await User.findByIdAndUpdate(req.params.id, { isActive: Boolean(req.body.isActive) }, { returnDocument: 'after' });
  if (!user) throw ApiError.notFound('User not found');
  res.json({ success: true, user });
}

export async function payments(_req, res) {
  const list = await Payment.find().select('-raw').populate('user', 'phone name').populate('garage', 'name').sort({ createdAt: -1 }).limit(300);
  res.json({ success: true, payments: list });
}
