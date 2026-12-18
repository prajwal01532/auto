import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import Garage from '../models/Garage.js';
import ServiceRequest from '../models/ServiceRequest.js';
import User from '../models/User.js';
import { rooms, setIO } from '../services/realtime.js';

async function canAccessRequest(socket, requestId) {
  const reqDoc = await ServiceRequest.findById(requestId).select('traveler garage');
  if (!reqDoc) return null;
  const { user, garageId } = socket.data;
  if (user.role === 'admin') return reqDoc;
  if (String(reqDoc.traveler) === String(user._id)) return reqDoc;
  if (garageId && String(reqDoc.garage) === String(garageId)) return reqDoc;
  return null;
}

export function initSockets(httpServer, corsOrigin) {
  const io = new Server(httpServer, { cors: { origin: corsOrigin, credentials: true } });
  setIO(io);

  io.use(async (socket, next) => {
    try {
      const { sub } = jwt.verify(socket.handshake.auth?.token, env.jwtSecret);
      const user = await User.findById(sub);
      if (!user?.isActive) return next(new Error('unauthorized'));
      socket.data.user = user;
      if (user.role === 'garage') {
        const garage = await Garage.findOne({ owner: user._id }).select('_id');
        socket.data.garageId = garage?._id;
      }
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const { user, garageId } = socket.data;
    socket.join(rooms.user(user._id));
    if (garageId) socket.join(rooms.garage(garageId));
    if (user.role === 'admin') socket.join(rooms.admin);

    socket.on('request:join', async (requestId, ack) => {
      const ok = await canAccessRequest(socket, requestId).catch(() => null);
      if (ok) socket.join(rooms.request(requestId));
      ack?.({ ok: Boolean(ok) });
    });
    socket.on('request:leave', (requestId) => socket.leave(rooms.request(requestId)));

    // Mechanic shares live position while en route.
    socket.on('location:update', async ({ requestId, lat, lng }) => {
      if (!garageId || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const updated = await ServiceRequest.findOneAndUpdate(
        { _id: requestId, garage: garageId, status: { $in: ['assigned', 'en_route', 'in_progress'] } },
        { garageLiveLocation: { lat, lng, at: new Date() } },
        { returnDocument: 'after' }
      ).catch(() => null);
      if (updated) io.to(rooms.request(requestId)).emit('location:update', { requestId, lat, lng, at: Date.now() });
    });

    socket.on('chat:send', async ({ requestId, text }, ack) => {
      const clean = String(text || '').trim().slice(0, 1000);
      if (!clean) return ack?.({ ok: false });
      const reqDoc = await canAccessRequest(socket, requestId).catch(() => null);
      if (!reqDoc) return ack?.({ ok: false });
      const message = { from: user._id, role: user.role, text: clean, at: new Date() };
      await ServiceRequest.updateOne({ _id: requestId }, { $push: { messages: message } });
      io.to(rooms.request(requestId)).emit('chat:message', { requestId, ...message });
      ack?.({ ok: true });
    });
  });

  return io;
}
