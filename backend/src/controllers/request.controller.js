import { z } from 'zod';
import { uploadBuffer } from '../config/cloudinary.js';
import { ACTIVE_STATUSES, DOORSTEP_SERVICES, SOS_ISSUES, VEHICLE_TYPES } from '../models/constants.js';
import Garage from '../models/Garage.js';
import Offer from '../models/Offer.js';
import ServiceRequest from '../models/ServiceRequest.js';
import Settings from '../models/Settings.js';
import Vehicle from '../models/Vehicle.js';
import { broadcastRequest, nearestGarageKm, notifyRequestUpdate } from '../services/dispatch.js';
import { emitTo, rooms } from '../services/realtime.js';
import { ApiError } from '../utils/ApiError.js';
import { randomDigits, roundMoney } from '../utils/codes.js';
import { haversineKm, point } from '../utils/geo.js';

const SOS_TTL_MS = 2 * 60 * 60 * 1000; // open SOS requests expire after 2h without acceptance
const UNPAID_TTL_MS = 30 * 60 * 1000; // requests expire if the advance is not paid within 30 min
const MIN_ADVANCE = 10; // smallest wallet transfer; a garage 300 m away costs Rs 30, never less than Rs 10

/** Advance = exact distance to the nearest garage × per-km rate (no 1 km minimum). */
function advanceQuote(distanceKm, settings) {
  const km = Math.round(distanceKm * 10) / 10;
  return { distanceKm: km, perKmRate: settings.perKmRate, amount: Math.max(MIN_ADVANCE, Math.round(km * settings.perKmRate)) };
}

const baseRequest = {
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  landmark: z.string().trim().max(200).optional(),
  description: z.string().trim().max(1000).optional(),
  vehicleId: z.string().optional(),
  vehicleType: z.enum(VEHICLE_TYPES).optional(),
  plate: z.string().trim().max(30).optional(),
  contactPhone: z.string().trim().max(15).optional(),
  radiusKm: z.coerce.number().optional(),
};
export const sosSchema = z.object({ ...baseRequest, issueType: z.enum(SOS_ISSUES) });
export const doorstepSchema = z.object({
  ...baseRequest,
  serviceCategory: z.enum(DOORSTEP_SERVICES),
  scheduledAt: z.coerce.date().refine((d) => d > new Date(), 'Pick a future date and time'),
});
export const offerSchema = z.object({
  etaMinutes: z.coerce.number().int().min(1).max(24 * 60),
  baseInspectionRate: z.coerce.number().min(0).max(100000).optional(),
  repairMin: z.coerce.number().min(0).max(1000000),
  repairMax: z.coerce.number().min(0).max(1000000),
  note: z.string().trim().max(300).optional(),
}).refine((o) => o.repairMax >= o.repairMin, { message: 'The estimate max must be at least the min', path: ['repairMax'] });
export const otpSchema = z.object({ otp: z.string().regex(/^\d{4}$/) });
export const invoiceSchema = z.object({
  items: z
    .array(
      z.object({
        rateItemId: z.string().optional(), // line taken from the garage's price list
        description: z.string().trim().max(120).optional().default(''),
        kind: z.enum(['part', 'labor', 'other']).default('other'),
        qty: z.coerce.number().min(0.01).max(1000).default(1),
        unitPrice: z.coerce.number().min(0).max(1000000),
      })
    )
    .max(40),
});
export const reviewSchema = z.object({ rating: z.coerce.number().int().min(1).max(5), comment: z.string().trim().max(500).optional() });

async function resolveVehicle(userId, body) {
  if (body.vehicleId) {
    const v = await Vehicle.findOne({ _id: body.vehicleId, owner: userId });
    if (!v) throw ApiError.badRequest('Unknown vehicle');
    return { type: v.type, plate: v.plate, make: v.make, model: v.model };
  }
  const v = await Vehicle.findOne({ owner: userId, isDefault: true });
  if (body.vehicleType || body.plate) return { type: body.vehicleType || v?.type, plate: body.plate || v?.plate };
  return v ? { type: v.type, plate: v.plate, make: v.make, model: v.model } : {};
}

async function uploadMedia(files, userId) {
  const folder = `requests/${userId}`;
  const [photo, voiceNote] = await Promise.all([
    files?.photo?.[0] ? uploadBuffer(files.photo[0].buffer, { folder, resourceType: 'image' }) : undefined,
    files?.voiceNote?.[0] ? uploadBuffer(files.voiceNote[0].buffer, { folder, resourceType: 'video' }) : undefined,
  ]);
  return { photo, voiceNote };
}

function clampRadius(settings, value, fallback) {
  return Math.min(Math.max(Number(value) || fallback, settings.minRadiusKm), settings.maxRadiusKm);
}

/** Loads a request and checks the caller is its traveler, its garage, or an admin. */
async function loadAccessible(req, { withOtp = false } = {}) {
  const q = ServiceRequest.findById(req.params.id)
    .populate('garage', 'name phone address rating ratingCount location baseInspectionRate')
    .populate('acceptedOffer', 'etaMinutes distanceKm estimateTotal repairMin repairMax');
  if (withOtp) q.select('+arrivalOtp');
  const doc = await q;
  if (!doc) throw ApiError.notFound('Request not found');
  const { user } = req;
  const isTraveler = String(doc.traveler) === String(user._id);
  let isGarage = false;
  if (user.role === 'garage') {
    const g = await Garage.findOne({ owner: user._id }).select('_id');
    isGarage = Boolean(g && doc.garage && String(doc.garage._id) === String(g._id));
    req.garage = g;
  }
  if (!isTraveler && !isGarage && user.role !== 'admin') throw ApiError.forbidden();
  return { doc, isTraveler, isGarage };
}

async function expireStale() {
  await ServiceRequest.updateMany(
    { status: 'awaiting_payment', createdAt: { $lt: new Date(Date.now() - UNPAID_TTL_MS) } },
    { status: 'expired', $push: { timeline: { status: 'expired', at: new Date(), note: 'Advance payment not completed in time' } } }
  );
  const cutoff = new Date(Date.now() - SOS_TTL_MS);
  await ServiceRequest.updateMany(
    { kind: 'sos', status: 'open', createdAt: { $lt: cutoff } },
    { status: 'expired', $push: { timeline: { status: 'expired', at: new Date(), note: 'No offer accepted in time' } } }
  );
}

export async function createRequest(kind, user, body, files, source = 'app') {
  const settings = await Settings.get();
  if (kind === 'sos') {
    const active = await ServiceRequest.exists({ traveler: user._id, kind: 'sos', status: { $in: ACTIVE_STATUSES } });
    if (active) throw ApiError.conflict('You already have an active SOS request');
  }
  const vehicle = await resolveVehicle(user._id, body);
  const radiusKm = clampRadius(settings, body.radiusKm, kind === 'doorstep' ? 15 : settings.defaultRadiusKm);
  const location = point(body.lng, body.lat);

  // App requests are charged an advance (travel fee, per km to the nearest garage) before any garage is alerted.
  let advance;
  if (source === 'app') {
    const distanceKm = await nearestGarageKm({ kind, location, radiusKm, vehicle, issueType: body.issueType });
    if (distanceKm == null) throw ApiError.badRequest(`No verified garage is available within ${radiusKm} km. Try a wider search radius.`);
    advance = { ...advanceQuote(distanceKm, settings), status: 'unpaid' };
  }

  const media = await uploadMedia(files, user._id);
  const request = new ServiceRequest({
    kind,
    source,
    traveler: user._id,
    contactPhone: body.contactPhone || user.phone,
    vehicle,
    issueType: kind === 'sos' ? body.issueType : undefined,
    serviceCategory: kind === 'doorstep' ? body.serviceCategory : undefined,
    scheduledAt: kind === 'doorstep' ? body.scheduledAt : undefined,
    description: body.description || '',
    landmark: body.landmark || '',
    location,
    radiusKm,
    ...(advance ? { advance } : {}),
    ...media,
  });
  if (advance) {
    request.setStatus('awaiting_payment', 'Waiting for advance payment');
    await request.save();
    return { request, notifiedGarages: 0, advance };
  }
  request.setStatus('open', source === 'sms' ? 'Received via offline SMS SOS' : undefined);
  await request.save();
  const notifiedGarages = await broadcastRequest(request);
  return { request, notifiedGarages };
}

export const quoteSchema = z.object({
  kind: z.enum(['sos', 'doorstep']).default('sos'),
  lat: baseRequest.lat,
  lng: baseRequest.lng,
  radiusKm: baseRequest.radiusKm,
  vehicleId: z.string().optional(),
  issueType: z.enum(SOS_ISSUES).optional(),
});

/** Tells the traveler, before they commit, whether a garage can reach them and what the advance will be. */
export async function quote(req, res) {
  const { kind, lat, lng, radiusKm, vehicleId, issueType } = req.validated;
  const settings = await Settings.get();
  const vehicle = await resolveVehicle(req.user._id, { vehicleId: vehicleId || undefined }).catch(() => ({}));
  const radius = clampRadius(settings, radiusKm, kind === 'doorstep' ? 15 : settings.defaultRadiusKm);
  const distanceKm = await nearestGarageKm({ kind, location: point(lng, lat), radiusKm: radius, vehicle, issueType });
  if (distanceKm == null) return res.json({ success: true, available: false, radiusKm: radius, perKmRate: settings.perKmRate, currency: settings.currency });
  res.json({ success: true, available: true, ...advanceQuote(distanceKm, settings), currency: settings.currency, radiusKm: radius });
}

export async function createSos(req, res) {
  const result = await createRequest('sos', req.user, req.body, req.files);
  res.status(201).json({ success: true, ...result });
}

export async function createDoorstep(req, res) {
  const result = await createRequest('doorstep', req.user, req.body, req.files);
  res.status(201).json({ success: true, ...result });
}

export async function listMine(req, res) {
  const filter = { traveler: req.user._id };
  if (req.query.kind) filter.kind = req.query.kind;
  if (req.query.active === 'true') filter.status = { $in: ACTIVE_STATUSES };
  const requests = await ServiceRequest.find(filter).populate('garage', 'name phone rating').sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, requests });
}

export async function getOne(req, res) {
  await expireStale();
  const { doc, isTraveler, isGarage } = await loadAccessible(req, { withOtp: true });
  const out = doc.toObject();
  // Only the traveler sees the arrival OTP, and only until work has started.
  if (!isTraveler || !['assigned', 'en_route'].includes(doc.status)) delete out.arrivalOtp;
  const offerCount = await Offer.countDocuments({ request: doc._id, status: { $ne: 'withdrawn' } });
  let myOffer = null;
  if (req.user.role === 'garage' && req.garage) myOffer = await Offer.findOne({ request: doc._id, garage: req.garage._id });
  // Garages browsing the feed may view open requests that they could bid on.
  res.json({ success: true, request: out, offerCount, myOffer, viewer: { isTraveler, isGarage } });
}

export async function cancel(req, res) {
  const doc = await ServiceRequest.findOne({ _id: req.params.id, traveler: req.user._id });
  if (!doc) throw ApiError.notFound('Request not found');
  if (!['awaiting_payment', 'open', 'assigned', 'en_route'].includes(doc.status)) throw ApiError.badRequest(`Cannot cancel a request that is ${doc.status}`);
  doc.setStatus('cancelled', req.body?.reason);
  await doc.save();
  await Offer.updateMany({ request: doc._id, status: 'pending' }, { status: 'rejected' });
  notifyRequestUpdate(doc);
  res.json({ success: true, request: doc });
}

/* ---------- Garage side ---------- */

function assertEligible(garage) {
  if (garage.kycStatus !== 'verified') throw ApiError.forbidden('Your KYC is not verified yet');
  if (!garage.subscriptionActive) throw ApiError.forbidden('An active subscription is required to receive and bid on jobs');
}

export async function feed(req, res) {
  await expireStale();
  const g = req.garage;
  const eligible = g.kycStatus === 'verified' && g.subscriptionActive;
  if (!eligible) return res.json({ success: true, eligible, requests: [] });
  const settings = await Settings.get();
  const kinds = g.homeServiceCertified ? ['sos', 'doorstep'] : ['sos'];
  const rows = await ServiceRequest.aggregate([
    {
      $geoNear: {
        near: g.location,
        distanceField: 'distanceMeters',
        maxDistance: settings.maxRadiusKm * 1000,
        spherical: true,
        query: { status: 'open', kind: { $in: kinds } },
      },
    },
    { $match: { $expr: { $lte: ['$distanceMeters', { $multiply: ['$radiusKm', 1000] }] } } },
    { $limit: 50 },
    { $project: { arrivalOtp: 0, messages: 0, contactPhone: 0 } },
  ]);
  const offers = await Offer.find({ garage: g._id, request: { $in: rows.map((r) => r._id) } }).select('request status');
  const offered = new Map(offers.map((o) => [String(o.request), o.status]));
  const requests = rows.map((r) => ({
    ...r,
    distanceKm: Math.round(r.distanceMeters / 100) / 10,
    estTravelFee: Math.round((r.distanceMeters / 1000) * settings.perKmRate),
    myOfferStatus: offered.get(String(r._id)) || null,
  }));
  res.json({ success: true, eligible, requests });
}

export async function getForGarage(req, res) {
  // Lets an eligible garage view an open request it was alerted about.
  const doc = await ServiceRequest.findById(req.params.id).select('-messages').populate('traveler', 'name phone createdAt');
  if (!doc) throw ApiError.notFound('Request not found');
  const isMine = doc.garage && String(doc.garage) === String(req.garage._id);
  if (!isMine && doc.status !== 'open') throw ApiError.forbidden('This request is no longer open');
  const settings = await Settings.get();
  const distanceKm = haversineKm(req.garage.location.coordinates, doc.location.coordinates);
  const travelerId = doc.traveler?._id || doc.traveler;
  const [myOffer, history, ratingsGiven] = await Promise.all([
    Offer.findOne({ request: doc._id, garage: req.garage._id }),
    ServiceRequest.aggregate([{ $match: { traveler: travelerId } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    ServiceRequest.countDocuments({ traveler: travelerId, 'review.rating': { $exists: true } }),
  ]);
  const count = (s) => history.find((h) => h._id === s)?.n || 0;
  const t = doc.traveler || {};
  // The phone number is only shared once this garage is hired, so jobs stay on the platform.
  const traveler = {
    name: t.name || 'Traveler',
    memberSince: t.createdAt,
    phone: isMine ? doc.contactPhone || t.phone : undefined,
    requests: history.reduce((s, h) => s + h.n, 0),
    completed: count('completed'),
    cancelled: count('cancelled'),
    reviewsGiven: ratingsGiven,
  };
  const out = doc.toObject();
  out.traveler = travelerId;
  if (!isMine) delete out.contactPhone;
  res.json({ success: true, request: out, traveler, distanceKm, estTravelFee: Math.round(distanceKm * settings.perKmRate), myOffer });
}

export async function createOffer(req, res) {
  assertEligible(req.garage);
  const doc = await ServiceRequest.findById(req.params.id);
  if (!doc || doc.status !== 'open') throw ApiError.badRequest('This request is no longer accepting offers');
  if (doc.kind === 'doorstep' && !req.garage.homeServiceCertified) throw ApiError.forbidden('Only home-service certified garages can bid on doorstep bookings');
  const settings = await Settings.get();
  const distanceKm = haversineKm(req.garage.location.coordinates, doc.location.coordinates);
  if (distanceKm > doc.radiusKm) throw ApiError.badRequest(`You are ${distanceKm} km away, outside the ${doc.radiusKm} km request radius`);
  const baseInspectionRate = req.body.baseInspectionRate ?? req.garage.baseInspectionRate ?? settings.defaultBaseInspectionRate;
  const travelFee = Math.round(distanceKm * settings.perKmRate);
  const offer = await Offer.findOneAndUpdate(
    { request: doc._id, garage: req.garage._id },
    {
      distanceKm,
      etaMinutes: req.body.etaMinutes,
      baseInspectionRate,
      repairMin: req.body.repairMin,
      repairMax: req.body.repairMax,
      travelFee,
      estimateTotal: baseInspectionRate + travelFee,
      note: req.body.note || '',
      status: 'pending',
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
  const populated = await offer.populate('garage', 'name phone rating ratingCount isOnline');
  emitTo(rooms.request(doc._id), 'offer:new', { requestId: doc._id, offer: populated });
  emitTo(rooms.user(doc.traveler), 'offer:new', { requestId: doc._id, offer: populated });
  res.status(201).json({ success: true, offer: populated });
}

export async function withdrawOffer(req, res) {
  const offer = await Offer.findOneAndUpdate(
    { request: req.params.id, garage: req.garage._id, status: 'pending' },
    { status: 'withdrawn' },
    { returnDocument: 'after' }
  );
  if (!offer) throw ApiError.notFound('No pending offer to withdraw');
  emitTo(rooms.request(req.params.id), 'offer:withdrawn', { requestId: req.params.id, offerId: offer._id });
  res.json({ success: true, offer });
}

export async function listOffers(req, res) {
  const { doc } = await loadAccessible(req);
  const sortKey = { distance: 'distanceKm', eta: 'etaMinutes', price: 'estimateTotal' }[req.query.sort] || 'estimateTotal';
  let offers = await Offer.find({ request: doc._id, status: { $ne: 'withdrawn' } })
    .populate('garage', 'name phone address location rating ratingCount isOnline specializations stats')
    .sort({ [sortKey]: 1 });
  if (req.query.sort === 'rating') offers = offers.sort((a, b) => (b.garage?.rating || 0) - (a.garage?.rating || 0));
  res.json({ success: true, offers });
}

export async function acceptOffer(req, res) {
  const offer = await Offer.findOne({ _id: req.params.offerId, request: req.params.id, status: 'pending' });
  if (!offer) throw ApiError.notFound('Offer not available');
  const otp = randomDigits(4);
  const doc = await ServiceRequest.findOneAndUpdate(
    { _id: req.params.id, traveler: req.user._id, status: 'open' },
    {
      status: 'assigned',
      garage: offer.garage,
      acceptedOffer: offer._id,
      arrivalOtp: otp,
      assignedAt: new Date(),
      $push: { timeline: { status: 'assigned', at: new Date() } },
    },
    { returnDocument: 'after' }
  );
  if (!doc) throw ApiError.conflict('This request is no longer open');
  offer.status = 'accepted';
  await offer.save();
  await Offer.updateMany({ request: doc._id, _id: { $ne: offer._id }, status: 'pending' }, { status: 'rejected' });
  notifyRequestUpdate(doc, { acceptedOfferId: offer._id });
  emitTo(rooms.garage(offer.garage), 'job:assigned', { requestId: doc._id });
  res.json({ success: true, request: doc, arrivalOtp: otp });
}

export async function garageJobs(req, res) {
  const filter = { garage: req.garage._id };
  if (req.query.status === 'active') filter.status = { $in: ['assigned', 'en_route', 'in_progress', 'invoiced'] };
  else if (req.query.status) filter.status = req.query.status;
  const jobs = await ServiceRequest.find(filter).populate('traveler', 'name phone').sort({ updatedAt: -1 }).limit(100);
  res.json({ success: true, jobs });
}

async function loadGarageJob(req, allowed) {
  const doc = await ServiceRequest.findOne({ _id: req.params.id, garage: req.garage._id }).select('+arrivalOtp');
  if (!doc) throw ApiError.notFound('Job not found');
  if (allowed && !allowed.includes(doc.status)) throw ApiError.badRequest(`Job is currently ${doc.status}`);
  return doc;
}

export async function depart(req, res) {
  const doc = await loadGarageJob(req, ['assigned']);
  doc.setStatus('en_route');
  await doc.save();
  notifyRequestUpdate(doc);
  res.json({ success: true, request: doc });
}

export async function verifyArrival(req, res) {
  const doc = await loadGarageJob(req, ['assigned', 'en_route']);
  if (doc.arrivalOtp !== req.body.otp) throw ApiError.badRequest('Incorrect arrival OTP. Ask the traveler for the 4-digit code shown in their app.');
  doc.startedAt = new Date();
  doc.setStatus('in_progress', 'Arrival OTP verified');
  await doc.save();
  const minutes = Math.max(1, Math.round((doc.startedAt - (doc.assignedAt || doc.createdAt)) / 60000));
  if (doc.kind === 'sos') await Garage.updateOne({ _id: req.garage._id }, { $inc: { 'stats.totalResponseMinutes': minutes } });
  notifyRequestUpdate(doc);
  res.json({ success: true, request: doc });
}

/**
 * Bill lines must use the garage's public price list where possible: a listed item's price has to stay
 * inside its published min–max range. Anything else is allowed but marked "not on price list" for the traveler.
 */
function priceLines(garage, items) {
  const card = new Map((garage.rateCard || []).map((i) => [String(i._id), i]));
  return items.map((it) => {
    if (it.rateItemId) {
      const ref = card.get(it.rateItemId);
      if (!ref) throw ApiError.badRequest('A bill item is no longer on your price list. Refresh and try again.');
      const label = ref.brand ? `${ref.name} (${ref.brand})` : ref.name;
      if (it.unitPrice < ref.priceMin || it.unitPrice > ref.priceMax) {
        throw ApiError.badRequest(`${label}: price must be between ${ref.priceMin} and ${ref.priceMax} as on your price list`);
      }
      return { description: label, brand: ref.brand, kind: ref.kind, qty: it.qty, unitPrice: it.unitPrice, rateItem: ref._id, listed: true };
    }
    if (!it.description) throw ApiError.badRequest('Describe every item that is not on your price list');
    return { description: it.description, kind: it.kind, qty: it.qty, unitPrice: it.unitPrice, listed: false };
  });
}

export async function issueInvoice(req, res) {
  const doc = await loadGarageJob(req, ['in_progress', 'invoiced']);
  if (doc.payment?.status === 'paid') throw ApiError.badRequest('This job is already paid');
  const [settings, offer] = await Promise.all([Settings.get(), Offer.findById(doc.acceptedOffer)]);
  const travelFee = offer?.travelFee || 0;
  const items = [
    { description: 'Base inspection', kind: 'inspection', qty: 1, unitPrice: offer?.baseInspectionRate || 0 },
    { description: `Travel fee (${offer?.distanceKm || 0} km × ${settings.currency} ${settings.perKmRate})`, kind: 'travel', qty: 1, unitPrice: travelFee },
    ...priceLines(req.garage, req.body.items),
  ];
  const total = roundMoney(items.reduce((s, i) => s + i.qty * i.unitPrice, 0));
  const commissionRate = doc.kind === 'sos' ? settings.sosCommissionRate : settings.doorstepCommissionRate;
  const commission = roundMoney(total * commissionRate);
  // A submitted (not yet admin-checked) advance is still deducted, so the traveler is never asked to pay it twice.
  const advancePaid = ['paid', 'submitted'].includes(doc.advance?.status) ? doc.advance.amount : 0;
  doc.invoice = {
    items,
    travelFee,
    subtotal: roundMoney(total - travelFee),
    total,
    commissionRate,
    commission,
    garageEarning: roundMoney(total - commission),
    advancePaid,
    balanceDue: roundMoney(Math.max(0, total - advancePaid)),
    repairMin: offer?.repairMin,
    repairMax: offer?.repairMax,
    currency: settings.currency,
    issuedAt: new Date(),
  };
  if (doc.status !== 'invoiced') doc.setStatus('invoiced');
  await doc.save();
  notifyRequestUpdate(doc);
  res.json({ success: true, request: doc });
}

/** Marks a job complete after payment and updates garage stats. Used by cash + eSewa flows. */
export async function completePaidJob(doc, { method, refId, transactionUuid }) {
  doc.payment = { method, status: 'paid', refId, transactionUuid, paidAt: new Date() };
  doc.completedAt = new Date();
  doc.setStatus('completed', `Paid via ${method}`);
  await doc.save();
  await Garage.updateOne({ _id: doc.garage }, { $inc: { 'stats.jobsCompleted': 1 } });
  notifyRequestUpdate(doc);
  return doc;
}

export async function confirmCash(req, res) {
  const doc = await loadGarageJob(req, ['invoiced']);
  await completePaidJob(doc, { method: req.body?.method && ['cash', 'fonepay', 'khalti'].includes(req.body.method) ? req.body.method : 'cash' });
  res.json({ success: true, request: doc });
}

export async function review(req, res) {
  const doc = await ServiceRequest.findOne({ _id: req.params.id, traveler: req.user._id });
  if (!doc) throw ApiError.notFound('Request not found');
  if (doc.status !== 'completed') throw ApiError.badRequest('You can review once the job is completed');
  if (doc.review?.rating) throw ApiError.conflict('You already reviewed this job');
  doc.review = { ...req.body, at: new Date() };
  await doc.save();
  const garage = await Garage.findById(doc.garage);
  if (garage) {
    garage.rating = Math.round(((garage.rating * garage.ratingCount + req.body.rating) / (garage.ratingCount + 1)) * 10) / 10;
    garage.ratingCount += 1;
    await garage.save();
  }
  res.json({ success: true, request: doc });
}
