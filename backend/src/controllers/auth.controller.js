import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../config/env.js';
import { signToken } from '../middleware/auth.js';
import Garage from '../models/Garage.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

export const phoneSchema = z.string().trim().regex(/^9[6-9]\d{8}$/, 'Enter a valid 10-digit Nepali mobile number');
const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address').max(120);

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80),
  email: emailSchema,
  phone: phoneSchema,
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  role: z.enum(['traveler', 'garage']).default('traveler'),
});
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password') });
export const updateMeSchema = z.object({ name: z.string().trim().max(80).optional(), language: z.enum(['en', 'ne']).optional() });

async function sessionPayload(user) {
  const garage = user.role === 'garage' ? await Garage.findOne({ owner: user._id }) : null;
  const safe = user.toObject();
  delete safe.passwordHash;
  return { token: signToken(user), user: safe, garage };
}

export async function register(req, res) {
  const { name, email, phone, password, role } = req.body;
  if (await User.exists({ email })) throw ApiError.conflict('An account with this email already exists. Log in instead.');
  if (await User.exists({ phone })) throw ApiError.conflict('This phone number is already registered.');
  const passwordHash = await bcrypt.hash(password, env.bcryptRounds);
  const user = await User.create({ name, email, phone, role, passwordHash, lastLoginAt: new Date() });
  res.status(201).json({ success: true, ...(await sessionPayload(user)) });
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user?.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) throw ApiError.unauthorized('Incorrect email or password');
  if (!user.isActive) throw ApiError.forbidden('Account disabled');
  user.lastLoginAt = new Date();
  await user.save();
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
