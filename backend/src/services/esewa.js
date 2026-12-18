import crypto from 'node:crypto';
import { env } from '../config/env.js';

const sign = (message) => crypto.createHmac('sha256', env.esewa.secret).update(message).digest('base64');

/** Builds the signed form fields for eSewa ePay v2. */
export function buildEsewaForm({ amount, transactionUuid, successUrl, failureUrl }) {
  const total = String(amount);
  const fields = {
    amount: total,
    tax_amount: '0',
    total_amount: total,
    transaction_uuid: transactionUuid,
    product_code: env.esewa.merchantId,
    product_service_charge: '0',
    product_delivery_charge: '0',
    success_url: successUrl || env.esewa.successUrl,
    failure_url: failureUrl || env.esewa.failureUrl,
    signed_field_names: 'total_amount,transaction_uuid,product_code',
  };
  fields.signature = sign(`total_amount=${total},transaction_uuid=${transactionUuid},product_code=${fields.product_code}`);
  return { url: env.esewa.paymentUrl, fields };
}

/** Decodes and verifies the base64 `data` eSewa appends to the success URL. */
export function decodeEsewaResponse(data) {
  let payload;
  try {
    payload = JSON.parse(Buffer.from(data, 'base64').toString('utf8'));
  } catch {
    return null;
  }
  const names = String(payload.signed_field_names || '').split(',');
  const message = names.map((n) => `${n}=${payload[n]}`).join(',');
  const expected = Buffer.from(sign(message));
  const given = Buffer.from(String(payload.signature || ''));
  return given.length === expected.length && crypto.timingSafeEqual(given, expected) ? payload : null;
}

/** Server-to-server confirmation with eSewa. */
export async function checkEsewaStatus({ transactionUuid, totalAmount }) {
  const url = new URL(env.esewa.statusUrl);
  url.searchParams.set('product_code', env.esewa.merchantId);
  url.searchParams.set('total_amount', String(totalAmount));
  url.searchParams.set('transaction_uuid', transactionUuid);
  const res = await fetch(url);
  if (!res.ok) return { status: 'ERROR' };
  return res.json();
}
