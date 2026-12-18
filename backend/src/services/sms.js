import { env } from '../config/env.js';

/** Sends an SMS through Sparrow SMS when configured; otherwise logs it. */
export async function sendSms(to, text) {
  if (!env.sparrow.token) {
    console.log(`[SMS:dev] -> ${to}: ${text}`);
    return { delivered: false, dev: true };
  }
  const body = new URLSearchParams({ token: env.sparrow.token, from: env.sparrow.from, to, text });
  const res = await fetch('https://api.sparrowsms.com/v2/sms/', { method: 'POST', body });
  if (!res.ok) console.error('Sparrow SMS failed', res.status, await res.text());
  return { delivered: res.ok };
}
