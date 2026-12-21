import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';

try {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
} catch (err) {
  console.error(`Could not connect to MongoDB at ${config.mongoUri.replace(/\/\/[^@]*@/, '//***@')}.`);
  console.error('Check that MongoDB is running (or your Atlas connection string is right) and try again.');
  console.error(err.message);
  process.exit(1);
}

createApp().listen(config.port, () => {
  console.log(`API ready on http://localhost:${config.port}/api  (MongoDB connected)`);
});
