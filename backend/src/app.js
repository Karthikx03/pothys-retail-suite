import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import mongoose from 'mongoose';
import { config } from './config.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import customerRoutes from './routes/customers.js';
import productRoutes from './routes/products.js';
import supplierRoutes from './routes/suppliers.js';
import invoiceRoutes from './routes/invoices.js';
import paymentRoutes from './routes/payments.js';
import purchaseOrderRoutes from './routes/purchaseOrders.js';
import stockAdjustmentRoutes from './routes/stockAdjustments.js';
import salesReturnRoutes from './routes/salesReturns.js';
import reportRoutes from './routes/reports.js';
import settingsRoutes from './routes/settings.js';
import activityRoutes from './routes/activity.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Behind Vercel's / any reverse proxy: trust the first hop so rate limiting sees the real client IP.
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        // Allow same-origin / curl (no Origin) and the configured front-end origins.
        if (!origin || config.corsOrigin.includes('*') || config.corsOrigin.includes(origin)) return cb(null, true);
        return cb(null, false);
      },
      exposedHeaders: ['Content-Disposition'],
    }),
  );
  app.use(express.json({ limit: '200kb' }));
  if (config.env === 'development') app.use(morgan('dev'));

  app.get('/api/health', (_req, res) =>
    res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected', time: new Date().toISOString() }),
  );

  if (config.demoMode) {
    const locked = [
      ['POST', /^\/api\/auth\/change-password\/?$/],
      ['POST', /^\/api\/users\/?$/],
      ['PATCH', /^\/api\/users\/[^/]+\/?$/],
      ['PUT', /^\/api\/settings\/?$/],
    ];
    app.use((req, res, next) => {
      if (locked.some(([m, rx]) => req.method === m && rx.test(req.path))) {
        return res.status(403).json({ message: 'Staff accounts and store settings are read-only in the live demo' });
      }
      next();
    });
  }

  app.use('/api/auth', authRoutes);
  const api = express.Router();
  api.use(requireAuth);
  api.use('/users', userRoutes);
  api.use('/customers', customerRoutes);
  api.use('/products', productRoutes);
  api.use('/suppliers', supplierRoutes);
  api.use('/invoices', invoiceRoutes);
  api.use('/payments', paymentRoutes);
  api.use('/purchase-orders', purchaseOrderRoutes);
  api.use('/stock-adjustments', stockAdjustmentRoutes);
  api.use('/sales-returns', salesReturnRoutes);
  api.use('/reports', reportRoutes);
  api.use('/settings', settingsRoutes);
  api.use('/activity', activityRoutes);
  app.use('/api', api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
