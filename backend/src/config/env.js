import 'dotenv/config';

const required = ['MONGODB_URI', 'JWT_SECRET'];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing required env var: ${key}`);
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  apiPrefix: process.env.API_PREFIX || '/api/v1',
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 12,
  corsOrigins: (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 500,
  maxFileSize: Number(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024,
  cloudinary: {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  },
  esewa: {
    paymentUrl: process.env.ESEWAPAYMENT_URL,
    statusUrl: process.env.ESEWAPAYMENT_STATUS_CHECK_URL,
    merchantId: process.env.MERCHANT_ID || 'EPAYTEST',
    secret: process.env.SECRET,
    successUrl: process.env.SUCCESS_URL,
    failureUrl: process.env.FAILURE_URL,
  },
  otpDevMode: process.env.OTP_DEV_MODE === 'true',
  sparrow: { token: process.env.SPARROW_SMS_TOKEN, from: process.env.SPARROW_SMS_FROM || 'SahayogAuto' },
  smsWebhookToken: process.env.SMS_WEBHOOK_TOKEN,
  admin: { phone: process.env.ADMIN_PHONE, password: process.env.ADMIN_PASSWORD },
};
