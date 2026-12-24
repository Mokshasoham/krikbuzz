import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';

import { logger } from '../utils/logger.js';

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
      name: user.name,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export async function signupUser({ name, email, password }) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new AppError('Name must be between 2 and 80 characters', 400, 'INVALID_NAME');
  }
  if (!EMAIL_REGEX.test(cleanEmail)) {
    throw new AppError('Please provide a valid email address', 400, 'INVALID_EMAIL');
  }
  if (cleanPassword.length < 6 || cleanPassword.length > 128) {
    throw new AppError('Password must be between 6 and 128 characters', 400, 'INVALID_PASSWORD');
  }

  const existing = await User.findOne({ email: cleanEmail });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_TAKEN');
  }

  const passwordHash = await bcrypt.hash(cleanPassword, SALT_ROUNDS);

  // Security invariant: public signup ALWAYS creates a 'fan' account.
  // Any `role` field sent in the request body is intentionally ignored.
  const user = await User.create({
    name: cleanName,
    email: cleanEmail,
    passwordHash,
    role: 'fan',
  });

  return {
    token: signToken(user),
    user: user.toSafeObject(),
  };
}

export async function loginUser({ email, password }) {
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (!cleanEmail || !cleanPassword) {
    throw new AppError('Email and password are required', 400, 'MISSING_CREDENTIALS');
  }

  const user = await User.findOne({ email: cleanEmail });
  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  const passwordMatches = await bcrypt.compare(cleanPassword, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  return {
    token: signToken(user),
    user: user.toSafeObject(),
  };
}

export async function ensureAdminAccount({
  name = env.adminName,
  email = env.adminEmail,
  password = env.adminPassword,
  allowPromote = process.env.ALLOW_ADMIN_PROMOTION === 'true',
} = {}) {
  if (!email || !password) {
    return { created: false, reason: 'ADMIN_EMAIL or ADMIN_PASSWORD not configured' };
  }

  const cleanEmail = email.trim().toLowerCase();
  const existing = await User.findOne({ email: cleanEmail });
  if (existing) {
    const passwordMatches = await bcrypt.compare(password, existing.passwordHash);
    if (existing.role === 'admin') {
      return {
        created: false,
        user: existing.toSafeObject(),
        reason: passwordMatches ? 'already_exists' : 'already_exists_password_mismatch',
      };
    }

    // Security invariant: NEVER blindly promote a public fan account solely because
    // its email matches ADMIN_EMAIL. Require password verification AND explicit opt-in.
    if (!passwordMatches || !allowPromote) {
      logger.warn('security.admin_seed_conflict', {
        email: cleanEmail,
        passwordMatches,
        allowPromote,
        reason: 'Refusing to promote existing non-admin account automatically',
      });
      return {
        created: false,
        promoted: false,
        reason: !passwordMatches
          ? 'email_conflict_password_mismatch'
          : 'email_conflict_promotion_disabled',
      };
    }

    existing.role = 'admin';
    await existing.save();
    logger.info('auth.admin_promoted_verified', { email: cleanEmail });
    return { created: false, promoted: true, user: existing.toSafeObject(), reason: 'promoted' };
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const admin = await User.create({
    name: name || 'Krikbuzz Admin',
    email: cleanEmail,
    passwordHash,
    role: 'admin',
  });

  return { created: true, user: admin.toSafeObject() };
}
