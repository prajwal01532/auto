import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { env } from '../config/env.js';
import { signToken } from '../middleware/auth.js';
import Garage from '../models/Garage.js';
import Otp from '../models/Otp.js';
import User from '../models/User.js';
import { sendSms } from '../services/sms.js';
import { ApiError } from '../utils/ApiError.js';
import { randomDigits } from '../utils/codes.js';

export const phoneSchema = z.string().trim().regex(/^9[6-9]\d{8}$/, 'Enter a valid 10-digit Nepali mobile number');
const hashCode = (phone, code) => crypto.createHmac('sha256', env.jwtSecret).update(`${phone}:${code}`).digest('hex');

export const requestOtpSchema = z.object({ phone: phoneSchema });
export const verifyOtpSchema = z.object({
  phone: phoneSchema,
  code: z.string().regex(/^\d{4}$/, 'OTP must be 4 digits'),
  role: z.enum(['traveler', 'garage']).optional(),
  name: z.string().trim().max(80).optional(),
});
export const adminLoginSchema = z.object({ phone: phoneSchema, password: z.string().min(6) });
export const updateMeSchema = z.object({ name: z.string().trim().max(80).optional(), language: z.enum(['en', 'ne']).optional() });

async function sessionPayload(user) {
  const garage = user.role === 'garage' ? await Garage.findOne({ owner: user._id }) : null;
  return { token: signToken(user), user, garage };
}

export async function requestOtp(req, res) {
  const { phone } = req.body;
  const recent = await Otp.findOne({ phone }).sort({ expiresAt: -1 });
  if (recent && recent.expiresAt.getTime() - Date.now() > 4.5 * 60 * 1000) {
    throw new ApiError(429, 'Please wait 30 seconds before requesting another code');
  }
  const code = randomDigits(4);
  await Otp.deleteMany({ phone });
  await Otp.create({ phone, codeHash: hashCode(phone, code), expiresAt: new Date(Date.now() + 5 * 60 * 1000) });
  await sendSms(phone, `Your Sahayog Auto code is ${code}. Valid for 5 minutes.`);
  res.json({ success: true, message: 'OTP sent', ...(env.otpDevMode && { devOtp: code }) });
}

export async function verifyOtp(req, res) {
  const { phone, code, role, name } = req.body;
  const otp = await Otp.findOne({ phone });
  if (!otp || otp.expiresAt < new Date()) throw ApiError.badRequest('Code expired, request a new one');
  if (otp.attempts >= 5) throw new ApiError(429, 'Too many attempts, request a new code');
  if (otp.codeHash !== hashCode(phone, code)) {
    otp.attempts += 1;
    await otp.save();
    throw ApiError.badRequest('Incorrect code');
  }
  await otp.deleteOne();

  let user = await User.findOne({ phone });
  if (user?.role === 'admin') throw ApiError.forbidden('Admins must sign in with a password');
  if (!user) user = await User.create({ phone, role: role || 'traveler', name: name || '' });
  else if (name && !user.name) user.name = name;
  if (!user.isActive) throw ApiError.forbidden('Account disabled');
  user.lastLoginAt = new Date();
  await user.save();
  res.json({ success: true, ...(await sessionPayload(user)) });
}

export async function adminLogin(req, res) {
  const { phone, password } = req.body;
  const user = await User.findOne({ phone, role: 'admin' }).select('+passwordHash');
  if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    throw ApiError.unauthorized('Invalid credentials');
  }
  user.lastLoginAt = new Date();
  await user.save();
  user.passwordHash = undefined;
  res.json({ success: true, ...(await sessionPayload(user)) });
}

export async function me(req, res) {
  const garage = req.user.role === 'garage' ? await Garage.findOne({ owner: req.user._id }) : null;
  res.json({ success: true, user: req.user, garage });
}

export async function updateMe(req, res) {
  Object.assign(req.user, req.body);
  await req.user.save();
  res.json({ success: true, user: req.user });
}
