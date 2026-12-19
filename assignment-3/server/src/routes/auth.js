import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { User } from '../models.js';
import { HttpError } from '../errors.js';
import { validateSignup } from '../validation.js';
import { hashPassword, checkPassword, signIn, signOut, publicUser } from '../auth.js';
import { config } from '../config.js';

const router = Router();

// Slow down password guessing: 10 sign-in attempts per 15 minutes per address
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false,
  skip: () => config.isTest,
  message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
});

// POST /api/auth/signup  create an attendee account and sign in
router.post('/signup', async (req, res) => {
  const { name, email, password } = validateSignup(req.body);
  if (await User.exists({ email })) throw new HttpError(409, 'An account with that email already exists.');
  const user = await User.create({ name, email, passwordHash: await hashPassword(password), role: 'attendee' });
  signIn(res, user);
  res.status(201).json({ user: publicUser(user) });
});

// POST /api/auth/login
router.post('/login', loginLimit, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!email || !password) throw new HttpError(422, 'Enter your email and password.', {
    ...(!email && { email: 'Enter your email.' }), ...(!password && { password: 'Enter your password.' }),
  });
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await checkPassword(password, user.passwordHash))) {
    throw new HttpError(401, 'Wrong email or password.');
  }
  signIn(res, user);
  res.json({ user: publicUser(user) });
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  signOut(res);
  res.status(204).end();
});

// GET /api/auth/me  who is signed in (null when nobody)
router.get('/me', (req, res) => {
  res.json({ user: publicUser(req.user) });
});

export default router;
