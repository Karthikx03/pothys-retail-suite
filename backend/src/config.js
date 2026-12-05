import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const env = process.env.NODE_ENV || 'development';

if (env === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

export const config = {
  env,
  port: Number(process.env.PORT) || 5001,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pothys_billing',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  // Public demo: account and store settings become read-only so visitors cannot lock each other out.
  demoMode: process.env.DEMO_MODE === 'true',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:8080,http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};
