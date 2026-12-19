import 'dotenv/config';

// All secrets and environment-specific settings come from environment variables
// (a local .env file in development). Nothing secret is written in the code.

const isTest = process.env.NODE_ENV === 'test';

function required(name, fallbackForTests) {
  const value = process.env[name] ?? (isTest ? fallbackForTests : undefined);
  if (!value) {
    console.error(`Missing environment variable ${name}. Copy server/.env.example to server/.env and fill it in.`);
    process.exit(1);
  }
  return value;
}

export const config = {
  env: process.env.NODE_ENV ?? 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isTest,
  port: Number(process.env.PORT ?? 4000),
  mongoUri: required('MONGODB_URI', 'mongodb://127.0.0.1:27017/ccs_test'),
  jwtSecret: required('JWT_SECRET', 'test-only-secret-that-is-long-enough-123456'),
  // Browser origins allowed to call the API with cookies (comma separated)
  clientOrigins: (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173')
    .split(',').map((o) => o.trim()).filter(Boolean),
  cookieSecure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  tokenHours: 8,
};

if (config.jwtSecret.length < 32) {
  console.error('JWT_SECRET must be at least 32 characters long.');
  process.exit(1);
}
