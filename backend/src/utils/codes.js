import crypto from 'node:crypto';
export const randomDigits = (n = 4) => String(crypto.randomInt(0, 10 ** n)).padStart(n, '0');
export const roundMoney = (n) => Math.round(Number(n) * 100) / 100;
