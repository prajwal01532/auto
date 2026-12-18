import mongoose from 'mongoose';
import { z } from 'zod';
import { uploadBuffer } from '../config/cloudinary.js';
import Garage from '../models/Garage.js';
import { DOORSTEP_SERVICES, SOS_ISSUES, SPECIALIZATIONS } from '../models/constants.js';
import Payout from '../models/Payout.js';
import { garageLedger } from '../services/ledger.js';
import ServiceRequest from '../models/ServiceRequest.js';
import Settings from '../models/Settings.js';
import { ApiError } from '../utils/ApiError.js';
import { haversineKm, parseLatLng, point } from '../utils/geo.js';
import { resolveLocationInput } from '../utils/mapLink.js';
import { phoneSchema } from './auth.controller.js';

const specsField = z.preprocess(
  (v) => (typeof v === 'string' ? (v.trim().startsWith('[') ? JSON.parse(v) : v.split(',').filter(Boolean)) : v),
  z.array(z.enum(SPECIALIZATIONS)).min(1, 'Choose at least one specialization')
);

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  ownerFullName: z.string().trim().min(2).max(100),
  phone: phoneSchema,
  address: z.string().trim().max(200).optional(),
  highway: z.string().trim().max(100).optional(),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  mapsLink: z.string().trim().max(500).optional(),
  specializations: specsField,
  citizenshipNumber: z.string().trim().min(3).max(40),
  panVatNumber: z.string().trim().min(3).max(40),
  baseInspectionRate: z.coerce.number().min(0).max(100000).optional(),
});

const rateItem = z.object({
  _id: z.string().optional(),
  kind: z.enum(['part', 'labor']),
  name: z.string().trim().min(2).max(80),
  brand: z.string().trim().max(60).optional().default(''),
  vehicle: z.enum(['bike', 'car', 'any']).default('any'),
  priceMin: z.coerce.number().min(0).max(1000000),
  priceMax: z.coerce.number().min(0).max(1000000),
}).refine((i) => i.priceMax >= i.priceMin, { message: 'Max price must be at least the min price' });
const estimate = z.object({
  issueType: z.enum([...SOS_ISSUES, ...DOORSTEP_SERVICES]),
  min: z.coerce.number().min(0).max(1000000),
  max: z.coerce.number().min(0).max(1000000),
}).refine((e) => e.max >= e.min, { message: 'Estimate max must be at least the min' });

export const updateSchema = z.object({
  about: z.string().trim().max(600).optional(),
  rateCard: z.array(rateItem).max(200).optional(),
  estimates: z.array(estimate).max(20).optional(),
  payout: z.object({
    method: z.enum(['esewa', 'khalti', 'bank']),
    accountName: z.string().trim().min(2).max(80),
    accountNumber: z.string().trim().min(5).max(40),
    bankName: z.string().trim().max(80).optional().default(''),
  }).refine((p) => p.method !== 'bank' || p.bankName, { message: 'Enter the bank name' }).optional(),
  name: z.string().trim().min(2).max(100).optional(),
  phone: phoneSchema.optional(),
  address: z.string().trim().max(200).optional(),
  highway: z.string().trim().max(100).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  mapsLink: z.string().trim().max(500).optional(),
  specializations: specsField.optional(),
  baseInspectionRate: z.coerce.number().min(0).max(100000).optional(),
  isOnline: z.boolean().optional(),
});

const upload = (file, folder) => uploadBuffer(file.buffer, { folder });

export const resolveSchema = z.object({
  input: z.string().trim().min(3).max(500),
  refLat: z.coerce.number().min(-90).max(90).optional(),
  refLng: z.coerce.number().min(-180).max(180).optional(),
});

/** Converts a pasted Google Maps link / Plus Code / coordinates into a map pin. */
export async function resolveLocation(req, res) {
  const { input, refLat, refLng } = req.body;
  const ref = refLat != null && refLng != null ? { lat: refLat, lng: refLng } : undefined;
  const loc = await resolveLocationInput(input, ref).catch((e) => { throw ApiError.badRequest(e.message); });
  if (!loc) throw ApiError.badRequest('Could not read a location from that. Paste the Google Maps share link, a Plus Code, or drop the pin on the map.');
  res.json({ success: true, ...loc });
}

/** Where the pasted link points, so admins can compare it with the map pin. Never blocks a save. */
async function linkLocation(mapsLink, pin) {
  if (!mapsLink) return undefined;
  const loc = await resolveLocationInput(mapsLink, pin).catch(() => null);
  return loc ? { lat: loc.lat, lng: loc.lng } : undefined;
}

export async function register(req, res) {
  const files = req.files || {};
  const existing = await Garage.findOne({ owner: req.user._id });
  if (existing && ['verified', 'pending'].includes(existing.kycStatus) && existing.documents?.citizenship) {
    throw ApiError.conflict(`Your garage is already registered (status: ${existing.kycStatus})`);
  }
  if (!files.citizenship?.[0] && !existing?.documents?.citizenship) throw ApiError.badRequest('Citizenship / National ID document is required');
  if (!files.panVat?.[0] && !existing?.documents?.panVat) throw ApiError.badRequest('PAN/VAT certificate is required');
  if (!files.storefront?.length && !existing?.documents?.storefront?.length) throw ApiError.badRequest('At least one storefront/tools photo is required');

  const folder = `garages/${req.user._id}`;
  const [citizenship, panVat, ...storefront] = await Promise.all([
    files.citizenship?.[0] ? upload(files.citizenship[0], folder) : existing?.documents?.citizenship,
    files.panVat?.[0] ? upload(files.panVat[0], folder) : existing?.documents?.panVat,
    ...(files.storefront?.length ? files.storefront.map((f) => upload(f, folder)) : existing?.documents?.storefront || []),
  ]);

  const { lat, lng, ...rest } = req.body;
  const data = {
    ...rest,
    mapsLink: rest.mapsLink || '',
    mapsLinkLocation: await linkLocation(rest.mapsLink, { lat, lng }),
    owner: req.user._id,
    location: point(lng, lat),
    documents: { citizenship, panVat, storefront },
    kycStatus: 'pending',
    kycNote: '',
  };
  const garage = existing ? await Object.assign(existing, data).save() : await Garage.create(data);
  res.status(existing ? 200 : 201).json({ success: true, garage });
}

export async function getMine(req, res) {
  res.json({ success: true, garage: req.garage });
}

export async function updateMine(req, res) {
  const { lat, lng, ...rest } = req.body;
  const g = req.garage;
  if (rest.isOnline && g.kycStatus !== 'verified') throw ApiError.badRequest('Your KYC must be verified before going online');
  Object.assign(g, rest);
  let reverify = false;
  if (lat !== undefined && lng !== undefined) {
    const movedKm = haversineKm(g.location.coordinates, [lng, lat]);
    g.location = point(lng, lat);
    // A verified garage that moves its pin must be re-checked, so travelers are never sent to a wrong address.
    if (g.kycStatus === 'verified' && movedKm >= 0.3) reverify = true;
  }
  if (rest.mapsLink !== undefined || reverify) {
    const [lngNow, latNow] = g.location.coordinates;
    g.mapsLinkLocation = await linkLocation(g.mapsLink, { lat: latNow, lng: lngNow });
  }
  if (reverify) {
    g.kycStatus = 'pending';
    g.kycNote = 'Garage location changed. Waiting for the team to re-verify the new location.';
    g.isOnline = false;
  }
  await req.garage.save();
  res.json({ success: true, garage: req.garage });
}

async function nearbyGarages({ lat, lng, radiusKm, limit = 50, onlyHomeService = false }) {
  const query = { ...Garage.eligibleFilter() };
  if (onlyHomeService) query.homeServiceCertified = true;
  return Garage.aggregate([
    {
      $geoNear: {
        near: point(lng, lat),
        distanceField: 'distanceMeters',
        maxDistance: radiusKm * 1000,
        spherical: true,
        query,
      },
    },
    { $limit: limit },
    {
      $project: {
        name: 1, phone: 1, address: 1, highway: 1, specializations: 1, rating: 1, ratingCount: 1,
        baseInspectionRate: 1, isOnline: 1, homeServiceCertified: 1, location: 1, stats: 1,
        priceItems: { $size: { $ifNull: ['$rateCard', []] } },
        distanceKm: { $round: [{ $divide: ['$distanceMeters', 1000] }, 1] },
      },
    },
  ]);
}

export async function nearby(req, res) {
  const pos = parseLatLng(req.query.lat, req.query.lng);
  if (!pos) throw ApiError.badRequest('lat and lng are required');
  const settings = await Settings.get();
  const radiusKm = Math.min(Math.max(Number(req.query.radiusKm) || settings.defaultRadiusKm, 1), settings.maxRadiusKm);
  const garages = await nearbyGarages({ ...pos, radiusKm, onlyHomeService: req.query.homeService === 'true' });
  res.json({ success: true, radiusKm, garages });
}

/** Compact list of top-rated garages for the traveler to cache for offline highway mode. */
export async function offlineDirectory(req, res) {
  const pos = parseLatLng(req.query.lat, req.query.lng);
  if (!pos) throw ApiError.badRequest('lat and lng are required');
  const settings = await Settings.get();
  const garages = await nearbyGarages({ ...pos, radiusKm: settings.offlineDirectoryKm, limit: 25 });
  garages.sort((a, b) => b.rating - a.rating || a.distanceKm - b.distanceKm);
  res.json({
    success: true,
    generatedAt: new Date(),
    center: pos,
    radiusKm: settings.offlineDirectoryKm,
    sosShortcode: settings.sosShortcode,
    garages: garages.map((g) => ({
      name: g.name, phone: g.phone, rating: g.rating, distanceKm: g.distanceKm,
      specializations: g.specializations, lat: g.location.coordinates[1], lng: g.location.coordinates[0],
    })),
  });
}

/** Public garage profile for travelers: details, price list, estimates and recent reviews. */
export async function publicProfile(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound('Garage not found');
  const g = await Garage.findOne({ _id: req.params.id, kycStatus: 'verified' })
    .select('name about phone address highway location specializations rating ratingCount baseInspectionRate isOnline homeServiceCertified rateCard estimates stats subscription createdAt');
  if (!g) throw ApiError.notFound('Garage not found');
  const reviews = await ServiceRequest.find({ garage: g._id, 'review.rating': { $exists: true } })
    .select('review issueType serviceCategory kind traveler')
    .populate('traveler', 'name')
    .sort({ 'review.at': -1 })
    .limit(20)
    .lean();
  const pos = parseLatLng(req.query.lat, req.query.lng);
  const out = g.toJSON();
  delete out.subscription;
  res.json({
    success: true,
    garage: { ...out, distanceKm: pos ? haversineKm(g.location.coordinates, [pos.lng, pos.lat]) : undefined, available: g.subscriptionActive },
    reviews: reviews.map((r) => ({ rating: r.review.rating, comment: r.review.comment, at: r.review.at, job: r.issueType || r.serviceCategory, by: (r.traveler?.name || 'Traveler').split(' ')[0] })),
  });
}

export async function myPayouts(req, res) {
  const [ledger, payouts] = await Promise.all([
    garageLedger(req.garage._id),
    Payout.find({ garage: req.garage._id }).sort({ createdAt: -1 }).limit(100),
  ]);
  res.json({ success: true, ledger, payouts, account: req.garage.payout });
}

export async function earnings(req, res) {
  const garageId = new mongoose.Types.ObjectId(String(req.garage._id));
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const sumSince = async (since) => {
    const [row] = await ServiceRequest.aggregate([
      { $match: { garage: garageId, status: 'completed', ...(since && { completedAt: { $gte: since } }) } },
      { $group: { _id: null, gross: { $sum: '$invoice.total' }, net: { $sum: '$invoice.garageEarning' }, commission: { $sum: '$invoice.commission' }, jobs: { $sum: 1 } } },
    ]);
    return row ? { gross: row.gross, net: row.net, commission: row.commission, jobs: row.jobs } : { gross: 0, net: 0, commission: 0, jobs: 0 };
  };
  const [today, month, allTime, daily] = await Promise.all([
    sumSince(startOfDay),
    sumSince(startOfMonth),
    sumSince(null),
    ServiceRequest.aggregate([
      { $match: { garage: garageId, status: 'completed', completedAt: { $gte: new Date(now - 30 * 86400000) } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$completedAt' } }, net: { $sum: '$invoice.garageEarning' }, jobs: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);
  res.json({ success: true, today, month, allTime, daily });
}
