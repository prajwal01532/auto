import crypto from 'node:crypto';
import { z } from 'zod';
import { env } from '../config/env.js';
import Garage from '../models/Garage.js';
import Payment from '../models/Payment.js';
import ServiceRequest from '../models/ServiceRequest.js';
import Settings from '../models/Settings.js';
import { buildEsewaForm, checkEsewaStatus, decodeEsewaResponse } from '../services/esewa.js';
import { ApiError } from '../utils/ApiError.js';
import { completePaidJob } from './request.controller.js';

export const subscriptionSchema = z.object({ plan: z.enum(['monthly', 'annual']) });
export const verifySchema = z.object({ data: z.string().min(10) });

const newUuid = (prefix) => `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

/** Send eSewa back to the same frontend the user came from, when it is an allowed origin. */
function redirectUrls(req) {
  const origin = req.headers.origin;
  if (origin && env.corsOrigins.includes(origin)) {
    return { successUrl: `${origin}/payment-success`, failureUrl: `${origin}/payment-failure` };
  }
  return { successUrl: env.esewa.successUrl, failureUrl: env.esewa.failureUrl };
}

export async function subscriptionCheckout(req, res) {
  const settings = await Settings.get();
  const amount = req.body.plan === 'annual' ? settings.annualPlanPrice : settings.monthlyPlanPrice;
  const payment = await Payment.create({
    user: req.user._id,
    purpose: 'subscription',
    garage: req.garage._id,
    plan: req.body.plan,
    amount,
    transactionUuid: newUuid('SUB'),
  });
  res.json({ success: true, payment, esewa: buildEsewaForm({ amount, transactionUuid: payment.transactionUuid, ...redirectUrls(req) }) });
}

export async function serviceCheckout(req, res) {
  const doc = await ServiceRequest.findOne({ _id: req.params.id, traveler: req.user._id });
  if (!doc) throw ApiError.notFound('Request not found');
  if (doc.status !== 'invoiced' || !doc.invoice?.total) throw ApiError.badRequest('There is no invoice to pay yet');
  const payment = await Payment.create({
    user: req.user._id,
    purpose: 'service',
    request: doc._id,
    garage: doc.garage,
    amount: doc.invoice.total,
    transactionUuid: newUuid('SRV'),
  });
  doc.payment = { ...doc.payment?.toObject?.(), method: 'esewa', status: 'pending', transactionUuid: payment.transactionUuid };
  await doc.save();
  res.json({ success: true, payment, esewa: buildEsewaForm({ amount: doc.invoice.total, transactionUuid: payment.transactionUuid, ...redirectUrls(req) }) });
}

async function applySubscription(payment) {
  const garage = await Garage.findById(payment.garage);
  const start = garage.subscription?.expiresAt > new Date() ? new Date(garage.subscription.expiresAt) : new Date();
  start.setMonth(start.getMonth() + (payment.plan === 'annual' ? 12 : 1));
  garage.subscription = { plan: payment.plan, expiresAt: start };
  await garage.save();
  return { garage };
}

export async function verifyEsewa(req, res) {
  const decoded = decodeEsewaResponse(req.body.data);
  if (!decoded) throw ApiError.badRequest('Invalid payment response signature');
  const payment = await Payment.findOne({ transactionUuid: decoded.transaction_uuid, user: req.user._id });
  if (!payment) throw ApiError.notFound('Payment not found');
  if (payment.status === 'complete') return res.json({ success: true, payment, alreadyProcessed: true });

  const status = await checkEsewaStatus({ transactionUuid: payment.transactionUuid, totalAmount: payment.amount });
  if (decoded.status !== 'COMPLETE' || status.status !== 'COMPLETE') {
    payment.status = 'failed';
    payment.raw = { decoded, status };
    await payment.save();
    throw ApiError.badRequest(`Payment not completed (status: ${status.status || decoded.status})`);
  }
  payment.status = 'complete';
  payment.refId = status.ref_id || decoded.transaction_code;
  payment.raw = { decoded, status };
  await payment.save();

  let result = {};
  if (payment.purpose === 'subscription') result = await applySubscription(payment);
  else {
    const doc = await ServiceRequest.findById(payment.request);
    if (doc && doc.status !== 'completed') {
      result.request = await completePaidJob(doc, { method: 'esewa', refId: payment.refId, transactionUuid: payment.transactionUuid });
    }
  }
  res.json({ success: true, payment, ...result });
}

export async function myPayments(req, res) {
  const payments = await Payment.find({ user: req.user._id }).select('-raw').sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, payments });
}
