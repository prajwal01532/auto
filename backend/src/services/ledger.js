import mongoose from 'mongoose';
import Payment from '../models/Payment.js';
import Payout from '../models/Payout.js';
import ServiceRequest from '../models/ServiceRequest.js';

const round = (n) => Math.round(n * 100) / 100;

/**
 * What the platform owes each garage.
 * Travelers pay the platform's QR (advance + any balance paid by QR). For each finished job the garage
 * is owed: verified QR money collected for that job − platform commission. Cash the traveler paid the
 * mechanic directly is already with the garage, so it is not owed (and can make a job negative:
 * the garage then owes commission, which is netted off).
 * A request cancelled after a garage was hired still pays that garage the verified advance (travel fee).
 */
export async function garageLedgers(garageIds) {
  const match = { garage: { $exists: true, $ne: null }, status: { $in: ['completed', 'cancelled'] } };
  if (garageIds) match.garage = { $in: garageIds.map((id) => new mongoose.Types.ObjectId(String(id))) };
  const jobs = await ServiceRequest.find(match)
    .select('garage status kind issueType serviceCategory invoice payment advance completedAt updatedAt assignedAt')
    .lean();
  const relevant = jobs.filter((j) => j.status === 'completed' || (j.status === 'cancelled' && j.assignedAt));
  const payments = await Payment.find({ request: { $in: relevant.map((j) => j._id) }, purpose: { $in: ['advance', 'service'] }, status: { $in: ['complete', 'pending_review'] } })
    .select('request amount status purpose')
    .lean();
  const byReq = new Map();
  for (const p of payments) {
    const k = String(p.request);
    const row = byReq.get(k) || { verified: 0, pending: 0 };
    row[p.status === 'complete' ? 'verified' : 'pending'] += p.amount;
    byReq.set(k, row);
  }

  const ledgers = new Map();
  for (const j of relevant) {
    const g = String(j.garage);
    const L = ledgers.get(g) || { garage: g, jobs: [], collected: 0, pendingVerification: 0, commission: 0, cashWithGarage: 0, earned: 0, owed: 0 };
    const pay = byReq.get(String(j._id)) || { verified: 0, pending: 0 };
    const completed = j.status === 'completed';
    const commission = completed ? j.invoice?.commission || 0 : 0;
    const cash = completed && j.payment?.method === 'cash' ? j.invoice?.balanceDue ?? 0 : 0;
    // Settle a job only once all its QR payments are verified, so an unchecked payment never shows as a debt.
    const owed = pay.pending > 0 ? 0 : round(pay.verified - commission);
    L.jobs.push({
      request: j._id, status: j.status, kind: j.kind, title: j.issueType || j.serviceCategory,
      date: j.completedAt || j.updatedAt, total: completed ? j.invoice?.total || 0 : 0,
      collected: pay.verified, pending: pay.pending, commission, cash, owed, method: j.payment?.method,
    });
    L.collected = round(L.collected + pay.verified);
    L.pendingVerification = round(L.pendingVerification + pay.pending);
    L.commission = round(L.commission + commission);
    L.cashWithGarage = round(L.cashWithGarage + cash);
    L.earned = round(L.earned + (completed ? j.invoice?.garageEarning || 0 : pay.verified));
    L.owed = round(L.owed + owed);
    ledgers.set(g, L);
  }

  const payoutMatch = garageIds ? { garage: { $in: garageIds } } : {};
  const paid = await Payout.aggregate([{ $match: payoutMatch }, { $group: { _id: '$garage', total: { $sum: '$amount' }, count: { $sum: 1 }, last: { $max: '$createdAt' } } }]);
  for (const p of paid) {
    const g = String(p._id);
    const L = ledgers.get(g) || { garage: g, jobs: [], collected: 0, pendingVerification: 0, commission: 0, cashWithGarage: 0, earned: 0, owed: 0 };
    L.paidOut = round(p.total);
    L.lastPayoutAt = p.last;
    ledgers.set(g, L);
  }
  for (const L of ledgers.values()) {
    L.paidOut = L.paidOut || 0;
    L.balance = round(L.owed - L.paidOut);
    L.jobs.sort((a, b) => new Date(b.date) - new Date(a.date));
  }
  return ledgers;
}

export async function garageLedger(garageId) {
  const ledgers = await garageLedgers([garageId]);
  return ledgers.get(String(garageId)) || { garage: String(garageId), jobs: [], collected: 0, pendingVerification: 0, commission: 0, cashWithGarage: 0, earned: 0, owed: 0, paidOut: 0, balance: 0 };
}
