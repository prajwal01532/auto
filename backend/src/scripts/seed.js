import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';
import Settings from '../models/Settings.js';
import User from '../models/User.js';

await connectDB();
await Settings.get();
if (!env.admin.email || !env.admin.password) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env');
const email = env.admin.email.trim().toLowerCase();
const passwordHash = await bcrypt.hash(env.admin.password, env.bcryptRounds);
await User.findOneAndUpdate(
  { email },
  { email, name: 'Super Admin', role: 'admin', passwordHash, isActive: true },
  { upsert: true, returnDocument: 'after' }
);
console.log(`Super Admin ready: ${email}`);
await mongoose.disconnect();
