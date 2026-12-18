import compression from 'compression';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/error.js';
import routes from './routes/index.js';

export const corsOrigin = (origin, cb) => {
  if (!origin || env.corsOrigins.includes(origin)) return cb(null, true);
  cb(new Error(`Origin ${origin} not allowed by CORS`));
};

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
app.use(env.apiPrefix, rateLimit({ windowMs: env.rateLimitWindowMs, limit: env.rateLimitMax, standardHeaders: true, legacyHeaders: false }));

app.get('/', (_req, res) => res.json({ success: true, name: 'Sahayog Auto API', docs: `${env.apiPrefix}/health` }));
app.use(env.apiPrefix, routes);
app.use(notFound);
app.use(errorHandler);

export default app;
