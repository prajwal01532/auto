import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { env } from '../config/env.js';
import Settings from '../models/Settings.js';
import User from '../models/User.js';

await connectDB();
await Settings.get();
if (!env.admin.phone || !env.admin.password) throw new Error('Set ADMIN_PHONE and ADMIN_PASSWORD in .env');
const passwordHash = await bcrypt.hash(env.admin.password, env.bcryptRounds);
await User.findOneAndUpdate(
  { phone: env.admin.phone },
  { phone: env.admin.phone, name: 'Super Admin', role: 'admin', passwordHash, isActive: true },
  { upsert: true, returnDocument: 'after' }
);
console.log(`Super Admin ready: phone ${env.admin.phone}`);
await mongoose.disconnect();
