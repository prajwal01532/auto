import mongoose from 'mongoose';
import User from '../models/User.js';
import { env } from './env.js';

export async function connectDB() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri);
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
  // An older version of this database had a plain unique email index that rejects a second user without an email.
  // Replace it with the partial index declared on the User model.
  const indexes = await User.collection.indexes().catch(() => []);
  if (indexes.some((i) => i.name === 'email_1' && !i.partialFilterExpression)) await User.collection.dropIndex('email_1');
  await User.createIndexes();
}
