import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { loadUser, checkOrigin } from './auth.js';
import { errorHandler, notFound } from './errors.js';
import authRoutes from './routes/auth.js';
import sessionRoutes from './routes/sessions.js';
import miscRoutes from './routes/misc.js';

// Builds the Express app without starting it, so tests can use it directly.
export function createApp() {
  const app = express();
  app.set('trust proxy', 1);   // correct protocol and IP behind Render/Heroku-style proxies
  app.disable('x-powered-by');

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        'default-src': ["'self'"],
        'style-src': ["'self'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'img-src': ["'self'", 'data:'],
      },
    },
  }));
  app.use(cors({ origin: config.clientOrigins, credentials: true }));
  app.use(express.json({ limit: '20kb' }));
  app.use(cookieParser());

  const api = express.Router();
  api.use(checkOrigin);
  api.use(loadUser);
  api.get('/health', (req, res) => res.json({ ok: true }));
  api.use('/auth', authRoutes);
  api.use('/sessions', sessionRoutes);
  api.use('/', miscRoutes);
  api.use(notFound);
  app.use('/api', api);

  // In production the built React app is served from the same address as the API
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.use((req, res, next) => (req.method === 'GET' ? res.sendFile(path.join(dist, 'index.html')) : next()));
  }

  app.use(errorHandler);
  return app;
}
