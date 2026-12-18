import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import Garage from '../models/Garage.js';
import User from '../models/User.js';

// Demo verified garages in Kathmandu. Phones are placeholders - replace with real ones.
const GARAGES = [
  {
    phone: '9800000001', name: 'Maitighar Auto Care', ownerFullName: 'Ram Shrestha',
    address: 'Maitighar Chowk, Kathmandu', coords: [85.3206, 27.6945],
    specializations: ['two_wheeler', 'four_wheeler', 'towing'],
  },
  {
    phone: '9800000002', name: 'Baneshwor Motors', ownerFullName: 'Hari Adhikari',
    address: 'Mid Baneshwor, Kathmandu', coords: [85.3427, 27.6893],
    specializations: ['two_wheeler', 'four_wheeler', 'ev'],
  },
  {
    phone: '9800000003', name: 'Chabahil Garage', ownerFullName: 'Sita Gurung',
    address: 'Chabahil, Kathmandu', coords: [85.3463, 27.7172],
    specializations: ['two_wheeler', 'four_wheeler'],
  },
];

await connectDB();
const expiresAt = new Date(Date.now() + 365 * 24 * 3600 * 1000);
for (const g of GARAGES) {
  // Raw collection: the shared DB has a legacy unique email_1 index that rejects multiple users with no email,
  // so each seeded owner gets a unique placeholder email (not part of the User schema).
  await User.collection.updateOne(
    { phone: g.phone },
    { $set: { phone: g.phone, name: g.ownerFullName, role: 'garage', isActive: true, email: `garage-${g.phone}@seed.local` } },
    { upsert: true }
  );
  const owner = await User.findOne({ phone: g.phone });
  await Garage.findOneAndUpdate(
    { owner: owner._id },
    {
      owner: owner._id, name: g.name, ownerFullName: g.ownerFullName, phone: g.phone, address: g.address,
      location: { type: 'Point', coordinates: g.coords }, specializations: g.specializations,
      kycStatus: 'verified', kycReviewedAt: new Date(), homeServiceCertified: true, isOnline: true,
      subscription: { plan: 'annual', expiresAt },
    },
    { upsert: true, returnDocument: 'after' }
  );
  console.log(`Verified garage ready: ${g.name}`);
}
await mongoose.disconnect();
