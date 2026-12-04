import { config } from './config.js';
import { connectDB } from './db.js';
import { createApp } from './app.js';
import User from './models/User.js';

async function ensureAdmin() {
  // Only bootstraps an account on an empty database; never resets an existing password.
  if (await User.exists({})) return;
  const admin = new User({ name: 'Arun Prakash', username: 'admin', email: 'admin@pothys.local', role: 'admin' });
  await admin.setPassword(process.env.ADMIN_PASSWORD || 'Admin@123');
  await admin.save();
  console.log('Created first admin account: username "admin" (change the password after signing in)');
}

try {
  await connectDB();
  await ensureAdmin();
  const app = createApp();
  app.listen(config.port, () => console.log(`Pothys API listening on http://localhost:${config.port}/api`));
} catch (err) {
  console.error('Failed to start server:', err.message);
  process.exit(1);
}
