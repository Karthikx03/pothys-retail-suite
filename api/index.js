// Vercel serverless entry: every /api/* request is handled by the Express app.
// The Mongo connection is created once per warm instance and reused across requests.
import { ensureConnected } from '../backend/src/db.js';
import { createApp } from '../backend/src/app.js';

const app = createApp();

export default async function handler(req, res) {
  try {
    await ensureConnected();
  } catch (err) {
    console.error('Database connection failed:', err.message);
    res.statusCode = 503;
    res.setHeader('content-type', 'application/json');
    return res.end(JSON.stringify({ message: 'Database is unavailable, please try again shortly' }));
  }
  return app(req, res);
}
