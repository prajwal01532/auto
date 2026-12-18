import mongoose from 'mongoose';
import { z } from 'zod';
import Conversation from '../models/Conversation.js';
import Garage from '../models/Garage.js';
import { emitTo, rooms } from '../services/realtime.js';
import { ApiError } from '../utils/ApiError.js';

export const startSchema = z.object({ garageId: z.string().refine((v) => mongoose.isValidObjectId(v), 'Unknown garage') });
export const messageSchema = z.object({ text: z.string().trim().min(1).max(1000) });

const KEEP = 500; // messages kept per conversation

/** The caller's side of the chat: a traveler's user id, or the garage they own. */
async function party(req) {
  if (req.user.role === 'traveler') return { role: 'traveler', filter: { traveler: req.user._id } };
  if (req.user.role === 'garage') {
    const g = await Garage.findOne({ owner: req.user._id }).select('_id');
    if (!g) throw ApiError.forbidden('Register your garage first');
    return { role: 'garage', garageId: g._id, filter: { garage: g._id } };
  }
  throw ApiError.forbidden();
}

const summary = (c, role) => {
  const last = c.messages?.[c.messages.length - 1];
  return {
    _id: c._id,
    garage: c.garage,
    traveler: role === 'garage' ? { _id: c.traveler?._id, name: c.traveler?.name || 'Traveler' } : undefined,
    lastMessage: last ? { text: last.text, role: last.role, at: last.at } : null,
    lastMessageAt: c.lastMessageAt,
    unread: role === 'traveler' ? c.unreadTraveler : c.unreadGarage,
  };
};

export async function start(req, res) {
  const garage = await Garage.findOne({ _id: req.body.garageId, kycStatus: 'verified' }).select('_id');
  if (!garage) throw ApiError.notFound('Garage not found');
  const convo = await Conversation.findOneAndUpdate(
    { traveler: req.user._id, garage: garage._id },
    { $setOnInsert: { traveler: req.user._id, garage: garage._id, lastMessageAt: new Date() } },
    { upsert: true, returnDocument: 'after' }
  );
  res.json({ success: true, conversationId: convo._id });
}

export async function list(req, res) {
  const p = await party(req);
  const convos = await Conversation.find(p.filter)
    .slice('messages', -1)
    .populate('garage', 'name isOnline rating ratingCount')
    .populate('traveler', 'name')
    .sort({ lastMessageAt: -1 })
    .limit(100);
  // Hide empty chats a traveler opened but never wrote in, from the garage's inbox.
  const rows = convos.filter((c) => p.role === 'traveler' || c.messages.length).map((c) => summary(c, p.role));
  res.json({ success: true, conversations: rows, unread: rows.reduce((s, c) => s + (c.unread || 0), 0) });
}

async function loadMine(req) {
  const p = await party(req);
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.notFound('Chat not found');
  const convo = await Conversation.findOne({ _id: req.params.id, ...p.filter });
  if (!convo) throw ApiError.notFound('Chat not found');
  return { p, convo };
}

export async function getOne(req, res) {
  const { p, convo } = await loadMine(req);
  const unreadKey = p.role === 'traveler' ? 'unreadTraveler' : 'unreadGarage';
  if (convo[unreadKey]) await Conversation.updateOne({ _id: convo._id }, { [unreadKey]: 0 });
  await convo.populate([{ path: 'garage', select: 'name phone isOnline rating ratingCount address' }, { path: 'traveler', select: 'name' }]);
  const out = convo.toObject();
  out.traveler = { _id: convo.traveler?._id, name: convo.traveler?.name || 'Traveler' }; // no phone/email in chat
  res.json({ success: true, conversation: out, me: p.role });
}

export async function send(req, res) {
  const { p, convo } = await loadMine(req);
  const message = { from: req.user._id, role: p.role, text: req.body.text, at: new Date() };
  const unreadOther = p.role === 'traveler' ? 'unreadGarage' : 'unreadTraveler';
  await Conversation.updateOne(
    { _id: convo._id },
    { $push: { messages: { $each: [message], $slice: -KEEP } }, $set: { lastMessageAt: message.at }, $inc: { [unreadOther]: 1 } }
  );
  const payload = { conversationId: convo._id, message };
  emitTo(rooms.user(convo.traveler), 'dm:message', payload);
  emitTo(rooms.garage(convo.garage), 'dm:message', payload);
  res.status(201).json({ success: true, message });
}

export async function markRead(req, res) {
  const { p, convo } = await loadMine(req);
  await Conversation.updateOne({ _id: convo._id }, { [p.role === 'traveler' ? 'unreadTraveler' : 'unreadGarage']: 0 });
  res.json({ success: true });
}
