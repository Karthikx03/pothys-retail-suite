import mongoose from 'mongoose';
import { config } from './config.js';

mongoose.set('strictQuery', true);

export async function connectDB(uri = config.mongoUri) {
  await mongoose.connect(uri);
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}

let pending;
/** Connect once and reuse the connection (serverless instances handle many requests). */
export async function ensureConnected(uri = config.mongoUri) {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  pending ??= connectDB(uri).catch((err) => {
    pending = undefined;
    throw err;
  });
  return pending;
}
