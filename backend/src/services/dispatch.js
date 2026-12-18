import Garage from '../models/Garage.js';
import { haversineKm } from '../utils/geo.js';
import { emitTo, rooms } from './realtime.js';

export const issueToSpecialization = (request) => {
  const type = request.vehicle?.type;
  if (request.issueType === 'towing') return 'towing';
  if (type === 'ev') return 'ev';
  if (type === 'bike') return 'two_wheeler';
  return 'four_wheeler';
};

/** Distance (km) to the nearest eligible garage that could serve this request, or null if none in range. */
export async function nearestGarageKm(request) {
  const filter = {
    ...Garage.eligibleFilter(),
    location: { $nearSphere: { $geometry: request.location, $maxDistance: request.radiusKm * 1000 } },
  };
  if (request.kind === 'doorstep') filter.homeServiceCertified = true;
  const spec = issueToSpecialization(request);
  const garages = await Garage.find(filter).select('location specializations').limit(30); // sorted nearest-first
  const match = garages.find((g) => !g.specializations?.length || g.specializations.includes(spec));
  return match ? haversineKm(match.location.coordinates, request.location.coordinates) : null;
}

/** Finds eligible garages near the request and pushes a live alert to each. */
export async function broadcastRequest(request) {
  const filter = {
    ...Garage.eligibleFilter(),
    location: {
      $nearSphere: { $geometry: request.location, $maxDistance: request.radiusKm * 1000 },
    },
  };
  if (request.kind === 'doorstep') filter.homeServiceCertified = true;
  const spec = issueToSpecialization(request);
  const garages = await Garage.find(filter).select('_id specializations location').limit(100);
  const matched = garages.filter((g) => !g.specializations?.length || g.specializations.includes(spec));
  const payload = { requestId: request._id, kind: request.kind, issueType: request.issueType, serviceCategory: request.serviceCategory };
  matched.forEach((g) => emitTo(rooms.garage(g._id), 'request:new', { ...payload, distanceKm: haversineKm(g.location.coordinates, request.location.coordinates) }));
  emitTo(rooms.admin, 'admin:request', { requestId: request._id, status: request.status });
  return matched.length;
}

export function notifyRequestUpdate(request, extra = {}) {
  const payload = { requestId: request._id, status: request.status, ...extra };
  emitTo(rooms.request(request._id), 'request:update', payload);
  emitTo(rooms.user(request.traveler._id || request.traveler), 'request:update', payload);
  if (request.garage) emitTo(rooms.garage(request.garage._id || request.garage), 'request:update', payload);
  emitTo(rooms.admin, 'admin:request', payload);
}
