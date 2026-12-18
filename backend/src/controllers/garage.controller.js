import mongoose from 'mongoose';
import { z } from 'zod';
import { uploadBuffer } from '../config/cloudinary.js';
import Garage from '../models/Garage.js';
import { SPECIALIZATIONS } from '../models/constants.js';
import ServiceRequest from '../models/ServiceRequest.js';
import Settings from '../models/Settings.js';
import { ApiError } from '../utils/ApiError.js';
import { parseLatLng, point } from '../utils/geo.js';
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
  specializations: specsField,
  citizenshipNumber: z.string().trim().min(3).max(40),
  panVatNumber: z.string().trim().min(3).max(40),
  baseInspectionRate: z.coerce.number().min(0).max(100000).optional(),
});

export const updateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: phoneSchema.optional(),
  address: z.string().trim().max(200).optional(),
  highway: z.string().trim().max(100).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  specializations: specsField.optional(),
  baseInspectionRate: z.coerce.number().min(0).max(100000).optional(),
  isOnline: z.boolean().optional(),
});

const upload = (file, folder) => uploadBuffer(file.buffer, { folder });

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
  Object.assign(req.garage, rest);
  if (lat !== undefined && lng !== undefined) req.garage.location = point(lng, lat);
  if (rest.isOnline && req.garage.kycStatus !== 'verified') throw ApiError.badRequest('Your KYC must be verified before going online');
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
        baseInspectionRate: 1, isOnline: 1, homeServiceCertified: 1, location: 1,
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
