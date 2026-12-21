import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { config } from './config.js';
import { User } from './models.js';
import { HttpError } from './errors.js';

export const COOKIE = 'ccs_token';
const cookieOptions = () => ({
  httpOnly: true,                // JavaScript in the page cannot read the token
  sameSite: 'lax',               // not sent on cross-site form posts
  secure: config.cookieSecure,   // HTTPS only in production
  path: '/',
});

export const hashPassword = (plain) => bcrypt.hash(plain, 12);
export const checkPassword = (plain, hash) => bcrypt.compare(plain, hash);

/** Signs a JWT for the user and stores it in an httpOnly cookie. */
export function signIn(res, user) {
  const token = jwt.sign({ sub: String(user._id) }, config.jwtSecret, { expiresIn: `${config.tokenHours}h` });
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: config.tokenHours * 3600 * 1000 });
}

export function signOut(res) {
  res.clearCookie(COOKIE, cookieOptions());
}

export const publicUser = (u) => u && ({ id: String(u._id), name: u.name, email: u.email, role: u.role });

/** Reads the cookie on every request and puts the signed-in user (or null) on req.user. */
export async function loadUser(req, res, next) {
  req.user = null;
  const token = req.cookies?.[COOKIE];
  if (!token) return next();
  try {
    const { sub } = jwt.verify(token, config.jwtSecret);
    if (mongoose.isValidObjectId(sub)) req.user = await User.findById(sub).lean();
  } catch {
    signOut(res);   // expired or tampered token
  }
  next();
}

/** Blocks the route unless someone is signed in. */
export function requireAuth(req, res, next) {
  if (!req.user) throw new HttpError(401, 'Please sign in first.');
  next();
}

/** Blocks the route unless the signed-in user has one of the given roles. */
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) throw new HttpError(401, 'Please sign in first.');
  if (!roles.includes(req.user.role)) {
    throw new HttpError(403, `This needs a ${roles.join(' or ')} account.`);
  }
  next();
};

/** The chair can manage every session; organisers only the ones they own. */
export const canManage = (user, session) =>
  !!user && (user.role === 'chair' || String(session.owner?._id ?? session.owner) === String(user._id));

/**
 * CSRF defence for cookie auth: requests that change data must come from our own
 * front end. Browsers always send Origin on cross-site POST/PUT/PATCH/DELETE.
 */
export function checkOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (!origin) return next();   // non-browser clients (tests, curl) send no Origin
  const self = `${req.protocol}://${req.get('host')}`;
  if (origin === self || config.clientOrigins.includes(origin)) return next();
  throw new HttpError(403, 'Requests from this website are not allowed.');
}
