import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';
import { User } from './models.js';
import { seedDatabase } from './seed.js';

try {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
} catch (err) {
  console.error(`Could not connect to MongoDB at ${config.mongoUri.replace(/\/\/[^@]*@/, '//***@')}.`);
  console.error('Check that MongoDB is running (or your Atlas connection string is right) and try again.');
  console.error(err.message);
  process.exit(1);
}

// On a fresh deployment the database is empty. With SEED_ON_EMPTY=true the demo data is loaded once,
// and never again after that, so later bookings and changes are kept.
if (process.env.SEED_ON_EMPTY === 'true' && (await User.estimatedDocumentCount()) === 0) {
  await seedDatabase(process.env.SEED_PASSWORD);
  console.log('Empty database, so the demo data was loaded.');
}

createApp().listen(config.port, () => {
  console.log(`API ready on http://localhost:${config.port}/api  (MongoDB connected)`);
});
