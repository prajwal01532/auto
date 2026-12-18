import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as admin from '../controllers/admin.controller.js';
import * as auth from '../controllers/auth.controller.js';
import * as garage from '../controllers/garage.controller.js';
import * as payment from '../controllers/payment.controller.js';
import * as reminder from '../controllers/reminder.controller.js';
import * as request from '../controllers/request.controller.js';
import * as settings from '../controllers/settings.controller.js';
import * as sms from '../controllers/sms.controller.js';
import * as vehicle from '../controllers/vehicle.controller.js';
import { loadGarage, protect, requireRole } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { validate } from '../utils/validate.js';

const r = Router();
const traveler = [protect, requireRole('traveler')];
const garageOnly = [protect, requireRole('garage'), loadGarage];
const adminOnly = [protect, requireRole('admin')];
const otpLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { success: false, message: 'Too many OTP requests, try again later' } });

r.get('/health', (_req, res) => res.json({ success: true, service: 'sahayog-auto', time: new Date() }));
r.get('/settings/public', settings.getPublic);

// Auth
r.post('/auth/otp/request', otpLimiter, validate(auth.requestOtpSchema), auth.requestOtp);
r.post('/auth/otp/verify', otpLimiter, validate(auth.verifyOtpSchema), auth.verifyOtp);
r.post('/auth/admin/login', otpLimiter, validate(auth.adminLoginSchema), auth.adminLogin);
r.get('/auth/me', protect, auth.me);
r.patch('/auth/me', protect, validate(auth.updateMeSchema), auth.updateMe);

// Traveler: vehicles + Digital Glovebox
r.get('/vehicles', traveler, vehicle.list);
r.post('/vehicles', traveler, validate(vehicle.vehicleSchema), vehicle.create);
r.patch('/vehicles/:id', traveler, validate(vehicle.vehicleSchema.partial()), vehicle.update);
r.delete('/vehicles/:id', traveler, vehicle.remove);
r.get('/reminders', traveler, reminder.list);
r.post('/reminders', traveler, validate(reminder.reminderSchema), reminder.create);
r.patch('/reminders/:id', traveler, validate(reminder.reminderSchema.partial()), reminder.update);
r.delete('/reminders/:id', traveler, reminder.remove);

// Garage discovery (any signed-in user)
r.get('/garages/nearby', protect, garage.nearby);
r.get('/garages/offline-directory', protect, garage.offlineDirectory);

// Garage partner portal
const kycFiles = upload.fields([{ name: 'citizenship', maxCount: 1 }, { name: 'panVat', maxCount: 1 }, { name: 'storefront', maxCount: 5 }]);
r.post('/garages/register', protect, requireRole('garage'), kycFiles, validate(garage.registerSchema), garage.register);
r.get('/garages/me', garageOnly, garage.getMine);
r.patch('/garages/me', garageOnly, validate(garage.updateSchema), garage.updateMine);
r.get('/garages/me/earnings', garageOnly, garage.earnings);
r.get('/garages/me/feed', garageOnly, request.feed);
r.get('/garages/me/jobs', garageOnly, request.garageJobs);
r.post('/garages/me/subscription/checkout', garageOnly, validate(payment.subscriptionSchema), payment.subscriptionCheckout);

// Service requests (SOS + doorstep)
const media = upload.fields([{ name: 'photo', maxCount: 1 }, { name: 'voiceNote', maxCount: 1 }]);
r.post('/requests/sos', traveler, media, validate(request.sosSchema), request.createSos);
r.post('/requests/doorstep', traveler, media, validate(request.doorstepSchema), request.createDoorstep);
r.get('/requests/mine', traveler, request.listMine);
r.get('/requests/:id', protect, request.getOne);
r.post('/requests/:id/cancel', traveler, request.cancel);
r.get('/requests/:id/offers', protect, request.listOffers);
r.post('/requests/:id/offers/:offerId/accept', traveler, request.acceptOffer);
r.post('/requests/:id/review', traveler, validate(request.reviewSchema), request.review);
r.post('/requests/:id/pay/esewa', traveler, payment.serviceCheckout);
// garage actions on a request
r.get('/requests/:id/garage-view', garageOnly, request.getForGarage);
r.post('/requests/:id/offers', garageOnly, validate(request.offerSchema), request.createOffer);
r.delete('/requests/:id/offers/mine', garageOnly, request.withdrawOffer);
r.post('/requests/:id/depart', garageOnly, request.depart);
r.post('/requests/:id/arrive', garageOnly, validate(request.otpSchema), request.verifyArrival);
r.post('/requests/:id/invoice', garageOnly, validate(request.invoiceSchema), request.issueInvoice);
r.post('/requests/:id/confirm-payment', garageOnly, request.confirmCash);

// Payments
r.post('/payments/esewa/verify', protect, validate(payment.verifySchema), payment.verifyEsewa);
r.get('/payments/mine', protect, payment.myPayments);

// Offline SMS SOS gateway webhook
r.post('/sms/inbound', sms.inbound);

// Super Admin
r.get('/admin/stats', adminOnly, admin.stats);
r.get('/admin/telemetry', adminOnly, admin.telemetry);
r.get('/admin/garages', adminOnly, admin.listGarages);
r.get('/admin/garages/:id', adminOnly, admin.getGarage);
r.patch('/admin/garages/:id/kyc', adminOnly, validate(admin.kycSchema), admin.updateKyc);
r.post('/admin/garages/:id/subscription', adminOnly, validate(admin.grantSchema), admin.grantSubscription);
r.get('/admin/requests', adminOnly, admin.listRequests);
r.get('/admin/users', adminOnly, admin.listUsers);
r.patch('/admin/users/:id', adminOnly, admin.setUserActive);
r.get('/admin/payments', adminOnly, admin.payments);
r.put('/admin/settings', adminOnly, validate(settings.settingsSchema), settings.update);

export default r;
