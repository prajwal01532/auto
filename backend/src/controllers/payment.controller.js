import crypto from 'node:crypto';
import { z } from 'zod';
import { uploadBuffer } from '../config/cloudinary.js';
import Garage from '../models/Garage.js';
import Offer from '../models/Offer.js';
import Payment from '../models/Payment.js';
import ServiceRequest from '../models/ServiceRequest.js';
import Settings from '../models/Settings.js';
import { broadcastRequest, notifyRequestUpdate } from '../services/dispatch.js';
import { emitTo, rooms } from '../services/realtime.js';
import { ApiError } from '../utils/ApiError.js';
import { completePaidJob } from './request.controller.js';

/*
 * Manual QR payments. The payer scans the platform's eSewa/Khalti QR (wallet number in Settings),
 * pays, then submits the wallet's transaction ID and a screenshot here.
 * - advance: the request is released to garages immediately; an admin verifies afterwards.
 * - service: the job is marked paid immediately; an admin verifies afterwards.
 * - subscription: activated only after an admin approves.
 */

export const qrPaymentSchema = z.object({
  purpose: z.enum(['advance', 'service', 'subscription']),
  requestId: z.string().optional(),
  plan: z.enum(['monthly', 'annual']).optional(),
  wallet: z.enum(['esewa', 'khalti']),
  transactionId: z.string().trim().min(4, 'Enter the transaction ID from your eSewa or Khalti app').max(60),
});
export const reviewSchema = z.object({ action: z.enum(['approve', 'reject']), note: z.string().trim().max(300).optional() });

const newUuid = (prefix) => `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function loadTarget(req) {
  const { purpose, requestId, plan } = req.body;
  if (purpose === 'subscription') {
    if (req.user.role !== 'garage') throw ApiError.forbidden();
    if (!plan) throw ApiError.badRequest('Choose a plan');
    const garage = await Garage.findOne({ owner: req.user._id });
    if (!garage) throw ApiError.notFound('Complete your garage registration first');
    const settings = await Settings.get();
    return { garage, amount: plan === 'annual' ? settings.annualPlanPrice : settings.monthlyPlanPrice };
  }
  if (req.user.role !== 'traveler') throw ApiError.forbidden();
  const doc = await ServiceRequest.findOne({ _id: requestId, traveler: req.user._id });
  if (!doc) throw ApiError.notFound('Request not found');
  if (purpose === 'advance') {
    if (doc.status === 'expired') throw ApiError.badRequest('This request expired. Please send a new one.');
    if (doc.status !== 'awaiting_payment' || !doc.advance?.amount) throw ApiError.badRequest('This request does not need an advance payment');
    return { doc, amount: doc.advance.amount };
  }
  if (doc.status !== 'invoiced' || !doc.invoice?.total) throw ApiError.badRequest('There is no bill to pay yet');
  return { doc, amount: doc.invoice.balanceDue ?? doc.invoice.total };
}

export async function submitQr(req, res) {
  const { purpose, plan, wallet, transactionId } = req.body;
  const { doc, garage, amount } = await loadTarget(req);

  if (purpose === 'service' && amount <= 0) {
    await completePaidJob(doc, { method: wallet, transactionUuid: doc.advance?.transactionUuid });
    return res.json({ success: true, completed: true, request: doc });
  }

  const reused = await Payment.exists({ method: wallet, transactionId: new RegExp(`^${escapeRegex(transactionId)}$`, 'i'), status: { $in: ['pending_review', 'complete'] } });
  if (reused) throw ApiError.conflict('This transaction ID has already been used. Check the ID in your wallet app.');
  if (req.file && !/^image\//.test(req.file.mimetype)) throw ApiError.badRequest('The screenshot must be an image');
  const proof = req.file ? await uploadBuffer(req.file.buffer, { folder: 'payment-proofs', resourceType: 'image' }) : undefined;

  const payment = await Payment.create({
    user: req.user._id,
    purpose,
    request: doc?._id,
    garage: garage?._id || doc?.garage,
    plan: purpose === 'subscription' ? plan : undefined,
    amount,
    method: wallet,
    transactionId,
    proof,
    status: 'pending_review',
    transactionUuid: newUuid('QR'),
  });

  const result = { payment };
  if (purpose === 'advance') {
    doc.advance.status = 'submitted';
    doc.advance.transactionUuid = payment.transactionUuid;
    doc.advance.refId = transactionId;
    doc.advance.paidAt = new Date();
    doc.setStatus('open', `Advance paid by ${wallet} QR - alerting nearby garages`);
    await doc.save();
    result.notifiedGarages = await broadcastRequest(doc);
    notifyRequestUpdate(doc);
    result.request = doc;
  } else if (purpose === 'service') {
    result.request = await completePaidJob(doc, { method: wallet, refId: transactionId, transactionUuid: payment.transactionUuid });
  }
  emitTo(rooms.admin, 'admin:payment', { paymentId: payment._id, purpose });
  res.status(201).json({ success: true, ...result });
}

async function applySubscription(payment) {
  const garage = await Garage.findById(payment.garage);
  if (!garage) return;
  const start = garage.subscription?.expiresAt > new Date() ? new Date(garage.subscription.expiresAt) : new Date();
  start.setMonth(start.getMonth() + (payment.plan === 'annual' ? 12 : 1));
  garage.subscription = { plan: payment.plan, expiresAt: start };
  await garage.save();
  emitTo(rooms.garage(garage._id), 'garage:subscription', { expiresAt: start });
}

/** Admin confirms or rejects a QR payment after checking the wallet statement. */
export async function review(req, res) {
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw ApiError.notFound('Payment not found');
  if (payment.status !== 'pending_review') throw ApiError.badRequest(`This payment is already ${payment.status}`);
  const approve = req.body.action === 'approve';
  payment.status = approve ? 'complete' : 'rejected';
  payment.reviewedBy = req.user._id;
  payment.reviewedAt = new Date();
  payment.reviewNote = req.body.note || '';
  await payment.save();

  const doc = payment.request ? await ServiceRequest.findById(payment.request) : null;
  if (approve) {
    if (payment.purpose === 'subscription') await applySubscription(payment);
    if (payment.purpose === 'advance' && doc) { doc.advance.status = 'paid'; await doc.save(); }
  } else if (doc) {
    const reason = `Payment could not be verified${req.body.note ? `: ${req.body.note}` : ''}`;
    if (payment.purpose === 'advance') {
      doc.advance.status = 'rejected';
      if (!['completed', 'cancelled', 'expired'].includes(doc.status)) {
        doc.setStatus('cancelled', reason);
        await Offer.updateMany({ request: doc._id, status: 'pending' }, { status: 'rejected' });
      }
    } else if (payment.purpose === 'service' && doc.status === 'completed') {
      doc.payment = { status: 'unpaid' };
      doc.completedAt = undefined;
      doc.setStatus('invoiced', reason);
      if (doc.garage) await Garage.updateOne({ _id: doc.garage }, { $inc: { 'stats.jobsCompleted': -1 } });
    }
    await doc.save();
    notifyRequestUpdate(doc);
  }
  res.json({ success: true, payment });
}

export async function myPayments(req, res) {
  const payments = await Payment.find({ user: req.user._id }).select('-raw').sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, payments });
}
