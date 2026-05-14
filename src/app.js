import express from 'express';
import cors from 'cors';
import compression from 'compression';
import path from 'path';
import { fileURLToPath } from 'url';

import { JWT_SECRET, PAYSTACK_PUBLIC_KEY, PAYSTACK_SECRET_KEY } from './config/env.js';
import { allAsync, getAsync, runAsync } from './db/index.js';
import { createAuthorizeRoles, createVerifyToken } from './middleware/auth.js';
import { createAuthRouter } from './routes/auth.js';
import { createCustomersRouter } from './routes/customers.js';
import { createPaymentsRouter } from './routes/payments.js';
import { createProductsRouter } from './routes/products.js';
import { createReportsRouter } from './routes/reports.js';
import { createSalesRouter } from './routes/sales.js';
import { paystackRequest } from './services/paystack.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '../public');

export const createApp = () => {
  const app = express();
  const verifyToken = createVerifyToken(JWT_SECRET);
  const authorizeRoles = createAuthorizeRoles;

  app.disable('x-powered-by');
  app.use(cors());
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.static(publicDir));

  app.use('/api/auth', createAuthRouter({ allAsync, getAsync, runAsync, jwtSecret: JWT_SECRET, verifyToken, authorizeRoles }));
  app.use('/api/products', createProductsRouter({ allAsync, runAsync, verifyToken, authorizeRoles }));
  app.use('/api/sales', createSalesRouter({ allAsync, getAsync, runAsync, verifyToken, authorizeRoles }));
  app.use('/api/customers', createCustomersRouter({ allAsync, runAsync, verifyToken, authorizeRoles }));
  app.use('/api/reports', createReportsRouter({ allAsync, verifyToken, authorizeRoles }));
  app.use(
    '/api/payments',
    createPaymentsRouter({
      getAsync,
      runAsync,
      verifyToken,
      authorizeRoles,
      paystackRequest,
      paystackSecretKey: PAYSTACK_SECRET_KEY,
      paystackPublicKey: PAYSTACK_PUBLIC_KEY
    })
  );

  return app;
};
